#include <errno.h>
#include <signal.h>
#include <stdint.h>
#include <sys/iomsg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#include <sys/neutrino.h>
#include <sys/dispatch.h>
#include <sys/iomsg.h>

#include "msg_defs.h"

static volatile sig_atomic_t g_running = 1;

static void handle_signal(int sig)
{
    (void)sig;
    g_running = 0;
}

int main(void)
{
    struct sigaction sa;
    name_attach_t *attach;
    int exit_status = EXIT_SUCCESS;

    union {
        app_msg_t msg;
        struct _pulse pulse;
    } buffer;

    memset(&sa, 0, sizeof(sa));
    sa.sa_handler = handle_signal;
    sigemptyset(&sa.sa_mask);

    if (sigaction(SIGINT, &sa, NULL) == -1 ||
        sigaction(SIGTERM, &sa, NULL) == -1) {
        perror("sigaction");
        return EXIT_FAILURE;
    }

    attach = name_attach(NULL, SERVER_CHANNEL_NAME, 0);

    if (attach == NULL) {
        perror("name_attach");
        return EXIT_FAILURE;
    }

    printf("[SERVER] Started. Channel ID: %d\n", attach->chid);
    printf("[SERVER] Waiting for messages...\n");
    fflush(stdout);

    while (g_running) {
        struct _msg_info info;
        rcvid_t rcvid;

        memset(&buffer, 0, sizeof(buffer));
        memset(&info, 0, sizeof(info));

        rcvid = MsgReceive(attach->chid, &buffer,
                           sizeof(buffer), &info);

        if (rcvid == -1) {
            if (errno == EINTR) {
                if (!g_running)
                    break;
                continue;
            }

            perror("MsgReceive");
            exit_status = EXIT_FAILURE;
            break;
        }

        if (rcvid == 0) {
            if (buffer.pulse.code == _PULSE_CODE_DISCONNECT) {
                if (ConnectDetach(buffer.pulse.scoid) == -1)
                    perror("ConnectDetach");
            }
            continue;
        }

        if (info.msglen < (ssize_t)sizeof(uint16_t) ||
            info.srcmsglen < (ssize_t)sizeof(uint16_t)) {
            MsgError(rcvid, EINVAL);
            continue;
        }

        if (buffer.msg.type <= _IO_MAX) {
            if (buffer.msg.type == _IO_CONNECT) {
                if (MsgReply(rcvid, EOK, NULL, 0) == -1)
                    perror("MsgReply");
            } else {
                MsgError(rcvid, ENOSYS);
            }
            continue;
        }

        if (info.msglen != (ssize_t)sizeof(app_msg_t) ||
            info.srcmsglen != (ssize_t)sizeof(app_msg_t)) {
            MsgError(rcvid, EINVAL);
            continue;
        }

        app_reply_t reply;
        memset(&reply, 0, sizeof(reply));

        if (buffer.msg.type == MSG_TYPE_NORMAL) {
            printf("[SERVER] Received: %d\n", buffer.msg.value);

            reply.type = MSG_TYPE_NORMAL;
            reply.status = EOK;
           if (buffer.msg.value > INT32_MAX / 2 ||
    buffer.msg.value < INT32_MIN / 2) {
    fprintf(stderr, "[SERVER] Number is too large to double.\n");

    if (MsgError(rcvid, ERANGE) == -1) {
        perror("MsgError");
    }

    continue;
}

reply.result = buffer.msg.value * 2;

            if (MsgReply(rcvid, EOK, &reply, sizeof(reply)) == -1)
                perror("MsgReply");
        }
        else if (buffer.msg.type == MSG_TYPE_SHUTDOWN) {
            printf("[SERVER] Shutdown requested.\n");

            reply.type = MSG_TYPE_SHUTDOWN;
            reply.status = EOK;

            if (MsgReply(rcvid, EOK, &reply, sizeof(reply)) == -1) {
                perror("MsgReply");
                exit_status = EXIT_FAILURE;
            } else {
                g_running = 0;
            }
        }
        else {
            MsgError(rcvid, ENOSYS);
        }
    }

    printf("[SERVER] Cleaning up...\n");

    if (name_detach(attach, 0) == -1) {
        perror("name_detach");
        exit_status = EXIT_FAILURE;
    }

    printf("[SERVER] Stopped.\n");
    return exit_status;
}