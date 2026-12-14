#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <limits.h>

#include <sys/neutrino.h>
#include <sys/dispatch.h>
#include <sys/iomsg.h>

#include "msg_defs.h"

static void print_usage(const char *program)
{
    printf("Usage:\n");
    printf("  %s normal <integer>\n", program);
    printf("  %s shutdown\n", program);
}

static int parse_integer(const char *input, int32_t *result)
{
    char *endptr = NULL;
    long value;

    if (input == NULL || input[0] == '\0')
        return -1;

    errno = 0;
    value = strtol(input, &endptr, 10);

    if (errno == ERANGE || endptr == input || *endptr != '\0')
        return -1;

    if (value < INT32_MIN || value > INT32_MAX)
        return -1;

    *result = (int32_t)value;
    return 0;
}

int main(int argc, char *argv[])
{
    int coid;
    int status;
    int exit_status = EXIT_SUCCESS;

    app_msg_t request;
    app_reply_t reply;

    memset(&request, 0, sizeof(request));
    memset(&reply, 0, sizeof(reply));

    if (argc < 2) {
        print_usage(argv[0]);
        return EXIT_FAILURE;
    }

    if (strcmp(argv[1], "normal") == 0) {
        if (argc != 3) {
            print_usage(argv[0]);
            return EXIT_FAILURE;
        }

        request.type = MSG_TYPE_NORMAL;

        if (parse_integer(argv[2], &request.value) == -1) {
            fprintf(stderr, "Invalid integer: %s\n", argv[2]);
            return EXIT_FAILURE;
        }
    }
    else if (strcmp(argv[1], "shutdown") == 0) {
        if (argc != 2) {
            print_usage(argv[0]);
            return EXIT_FAILURE;
        }

        request.type = MSG_TYPE_SHUTDOWN;
    }
    else {
        print_usage(argv[0]);
        return EXIT_FAILURE;
    }

    coid = name_open(SERVER_CHANNEL_NAME, 0);

    if (coid == -1) {
        perror("name_open");
        return EXIT_FAILURE;
    }

    printf("[CLIENT] Connected to server.\n");

    status = MsgSend(
        coid,
        &request, sizeof(request),
        &reply, sizeof(reply)
    );

    if (status == -1) {
        perror("MsgSend");
        exit_status = EXIT_FAILURE;
    }
    else if (status != EOK) {
        fprintf(stderr, "Server returned error: %d\n", status);
        exit_status = EXIT_FAILURE;
    }
    else if (reply.type != request.type || reply.status != EOK) {
        fprintf(stderr, "Invalid or unsuccessful server reply.\n");
        exit_status = EXIT_FAILURE;
    }
    else if (request.type == MSG_TYPE_NORMAL) {
        printf("[CLIENT] Request successful.\n");
        printf("[CLIENT] Server result: %d\n", reply.result);
    }
    else {
        printf("[CLIENT] Server shutdown acknowledged.\n");
    }

    if (name_close(coid) == -1) {
        perror("name_close");
        exit_status = EXIT_FAILURE;
    }

    return exit_status;
}