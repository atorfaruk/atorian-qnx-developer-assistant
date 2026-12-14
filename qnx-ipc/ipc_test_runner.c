#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <signal.h>
#include <sys/wait.h>
#include <sys/neutrino.h>
#include <sys/dispatch.h>
#include <sys/iomsg.h>

#include "msg_defs.h"

#define TEST_VALUE 21
#define EXPECTED_RESULT 42
#define CLIENT_RETRIES 50

static volatile sig_atomic_t timed_out = 0;

static void handle_timeout(int sig)
{
    (void)sig;
    timed_out = 1;
}

static int run_client(void)
{
    int coid = -1;
    app_msg_t request;
    app_reply_t reply;

    memset(&request, 0, sizeof(request));
    memset(&reply, 0, sizeof(reply));

    for (int i = 0; i < CLIENT_RETRIES; i++) {
        coid = name_open(SERVER_CHANNEL_NAME, 0);

        if (coid != -1)
            break;

        usleep(100000);
    }

    if (coid == -1) {
        perror("[IPC TEST] name_open");
        return EXIT_FAILURE;
    }

    printf("[IPC TEST] Client connected.\n");

    request.type = MSG_TYPE_NORMAL;
    request.value = TEST_VALUE;

    int status = MsgSend(
        coid,
        &request, sizeof(request),
        &reply, sizeof(reply)
    );

    if (status != EOK) {
        fprintf(stderr, "[IPC TEST] Normal MsgSend failed: %d\n", status);
        name_close(coid);
        return EXIT_FAILURE;
    }

    if (reply.type != MSG_TYPE_NORMAL ||
        reply.status != EOK ||
        reply.result != EXPECTED_RESULT) {
        fprintf(stderr, "[IPC TEST] Incorrect normal response.\n");
        name_close(coid);
        return EXIT_FAILURE;
    }

    printf("[IPC TEST] PASS: %d returned %d.\n",
           TEST_VALUE, reply.result);

    memset(&request, 0, sizeof(request));
    memset(&reply, 0, sizeof(reply));

    request.type = MSG_TYPE_SHUTDOWN;

    status = MsgSend(
        coid,
        &request, sizeof(request),
        &reply, sizeof(reply)
    );

    if (status != EOK ||
        reply.type != MSG_TYPE_SHUTDOWN ||
        reply.status != EOK) {
        fprintf(stderr, "[IPC TEST] Shutdown request failed.\n");
        name_close(coid);
        return EXIT_FAILURE;
    }

    printf("[IPC TEST] PASS: Shutdown acknowledged.\n");

    if (name_close(coid) == -1) {
        perror("[IPC TEST] name_close");
        return EXIT_FAILURE;
    }

    return EXIT_SUCCESS;
}

int main(void)
{
    name_attach_t *attach;
    pid_t child;
    int child_status = 0;
    int server_success = 1;
    int shutdown_received = 0;

    struct sigaction sa;
    memset(&sa, 0, sizeof(sa));
    sa.sa_handler = handle_timeout;
    sigemptyset(&sa.sa_mask);

    if (sigaction(SIGALRM, &sa, NULL) == -1) {
        perror("[IPC TEST] sigaction");
        return EXIT_FAILURE;
    }

    attach = name_attach(NULL, SERVER_CHANNEL_NAME, 0);

    if (attach == NULL) {
        perror("[IPC TEST] name_attach");
        return EXIT_FAILURE;
    }

    printf("[IPC TEST] Server started. Channel ID: %d\n",
           attach->chid);
    fflush(stdout);

    child = fork();

    if (child == -1) {
        perror("[IPC TEST] fork");
        name_detach(attach, 0);
        return EXIT_FAILURE;
    }

    if (child == 0) {
        int result = run_client();
        fflush(stdout);
        fflush(stderr);
        _exit(result);
    }

    alarm(10);

    while (!shutdown_received && !timed_out) {
        union {
            app_msg_t msg;
            struct _pulse pulse;
        } buffer;

        struct _msg_info info;
        memset(&buffer, 0, sizeof(buffer));
        memset(&info, 0, sizeof(info));

        rcvid_t rcvid = MsgReceive(
            attach->chid, &buffer, sizeof(buffer), &info
        );

        if (rcvid == -1) {
            if (errno == EINTR)
                continue;

            perror("[IPC TEST] MsgReceive");
            server_success = 0;
            break;
        }

        if (rcvid == 0) {
            if (buffer.pulse.code == _PULSE_CODE_DISCONNECT)
                ConnectDetach(buffer.pulse.scoid);
            continue;
        }

        if (info.msglen < (ssize_t)sizeof(uint16_t) ||
            info.srcmsglen < (ssize_t)sizeof(uint16_t)) {
            MsgError(rcvid, EINVAL);
            server_success = 0;
            continue;
        }

        if (buffer.msg.type <= _IO_MAX) {
            if (buffer.msg.type == _IO_CONNECT)
                MsgReply(rcvid, EOK, NULL, 0);
            else
                MsgError(rcvid, ENOSYS);

            continue;
        }

        if (info.msglen != (ssize_t)sizeof(app_msg_t) ||
            info.srcmsglen != (ssize_t)sizeof(app_msg_t)) {
            MsgError(rcvid, EINVAL);
            server_success = 0;
            continue;
        }

        app_reply_t reply;
        memset(&reply, 0, sizeof(reply));

        if (buffer.msg.type == MSG_TYPE_NORMAL) {
            if (buffer.msg.value > INT32_MAX / 2 ||
                buffer.msg.value < INT32_MIN / 2) {
                MsgError(rcvid, ERANGE);
                server_success = 0;
                continue;
            }

            reply.type = MSG_TYPE_NORMAL;
            reply.status = EOK;
            reply.result = buffer.msg.value * 2;

            if (MsgReply(rcvid, EOK, &reply, sizeof(reply)) == -1) {
                perror("[IPC TEST] Normal MsgReply");
                server_success = 0;
                break;
            }
        }
        else if (buffer.msg.type == MSG_TYPE_SHUTDOWN) {
            reply.type = MSG_TYPE_SHUTDOWN;
            reply.status = EOK;

            if (MsgReply(rcvid, EOK, &reply, sizeof(reply)) == -1) {
                perror("[IPC TEST] Shutdown MsgReply");
                server_success = 0;
                break;
            }

            shutdown_received = 1;
        }
        else {
            MsgError(rcvid, ENOSYS);
            server_success = 0;
        }
    }

    alarm(0);

    if (timed_out) {
        fprintf(stderr, "[IPC TEST] FAIL: Test timed out.\n");
        server_success = 0;
        kill(child, SIGKILL);
    }

    if (waitpid(child, &child_status, 0) == -1) {
        perror("[IPC TEST] waitpid");
        server_success = 0;
    } else if (!WIFEXITED(child_status) ||
               WEXITSTATUS(child_status) != EXIT_SUCCESS) {
        fprintf(stderr, "[IPC TEST] Client process failed.\n");
        server_success = 0;
    }

    if (name_detach(attach, 0) == -1) {
        perror("[IPC TEST] name_detach");
        server_success = 0;
    }

    if (!shutdown_received)
        server_success = 0;

    if (server_success) {
        printf("[IPC TEST] PASS: Server shut down cleanly.\n");
        printf("[IPC TEST] ALL TESTS PASSED.\n");
        return EXIT_SUCCESS;
    }

    printf("[IPC TEST] TEST FAILED.\n");
    return EXIT_FAILURE;
}
