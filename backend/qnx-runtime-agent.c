
#define _POSIX_C_SOURCE 200809L

#include <sys/types.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/wait.h>
#include <sys/select.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <fcntl.h>
#include <unistd.h>
#include <signal.h>
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <time.h>
#define PORT 8001
#define MAX_BINARY_SIZE (5 * 1024 * 1024)
#define MAX_OUTPUT_SIZE (64 * 1024)
#define RUN_TIMEOUT_SECONDS 15
#define MAX_SECRET_SIZE 256

static const char *get_runtime_secret(void) {
    return getenv("QNX_RUNTIME_SECRET");
}
static int receive_all(int fd, void *buffer, size_t length) {
    char *p = buffer;
    size_t received = 0;

    while (received < length) {
        ssize_t n = recv(fd, p + received, length - received, 0);
        if (n <= 0) return -1;
        received += (size_t)n;
    }
    return 0;
}

static int send_all(int fd, const void *buffer, size_t length) {
    const char *p = buffer;
    size_t sent = 0;

    while (sent < length) {
        ssize_t n = send(fd, p + sent, length - sent, 0);
        if (n <= 0) return -1;
        sent += (size_t)n;
    }
    return 0;
}

static int receive_line(int fd, char *buffer, size_t capacity) {
    size_t i = 0;

    while (i + 1 < capacity) {
        char c;
        if (receive_all(fd, &c, 1) != 0) return -1;
        if (c == '\n') {
            buffer[i] = '\0';
            return 0;
        }
        if (c == '\r') continue;
        buffer[i++] = c;
    }

    return -1;
}

static void handle_client(int client) {
   char header[64];
char auth_line[MAX_SECRET_SIZE];
char size_line[32];
char output[MAX_OUTPUT_SIZE];
    const char *binary_path = "/tmp/atorian-app";
    int binary_fd = -1;
    int pipefd[2] = {-1, -1};
    int exit_code = 127;
    size_t output_length = 0;
    int timed_out = 0;

    if (receive_line(client, header, sizeof(header)) != 0 ||
        strcmp(header, "ATORIAN-RUN") != 0) {
        return;
    }
    const char *expected_secret = get_runtime_secret();

    if (expected_secret == NULL || expected_secret[0] == '\0') {
        fprintf(stderr, "ATORIAN: runtime secret is not configured.\n");
        return;
    }

    if (receive_line(client, auth_line, sizeof(auth_line)) != 0) {
        return;
    }

    size_t expected_length = strlen(expected_secret);
    size_t received_length = strlen(auth_line);

    if (expected_length == 0 ||
        expected_length >= MAX_SECRET_SIZE ||
        received_length != expected_length) {
        fprintf(stderr, "ATORIAN: authentication rejected.\n");
        return;
    }

    unsigned char difference = 0;

    for (size_t i = 0; i < expected_length; i++) {
        difference |= (unsigned char)expected_secret[i] ^
                      (unsigned char)auth_line[i];
    }

    if (difference != 0) {
        fprintf(stderr, "ATORIAN: authentication rejected.\n");
        return;
    }

    if (receive_line(client, size_line, sizeof(size_line)) != 0) {
        return;
    }

    char *end = NULL;
    unsigned long binary_size = strtoul(size_line, &end, 10);

    if (!end || *end != '\0' || binary_size == 0 ||
        binary_size > MAX_BINARY_SIZE) {
        return;
    }

    binary_fd = open(binary_path, O_WRONLY | O_CREAT | O_TRUNC, 0700);
    if (binary_fd < 0) return;

    char transfer_buffer[4096];
    unsigned long remaining = binary_size;

    while (remaining > 0) {
        size_t chunk = remaining < sizeof(transfer_buffer)
            ? (size_t)remaining : sizeof(transfer_buffer);

        if (receive_all(client, transfer_buffer, chunk) != 0) {
            close(binary_fd);
            unlink(binary_path);
            return;
        }

        size_t written = 0;
        while (written < chunk) {
            ssize_t n = write(binary_fd, transfer_buffer + written,
                              chunk - written);
            if (n <= 0) {
                close(binary_fd);
                unlink(binary_path);
                return;
            }
            written += (size_t)n;
        }

        remaining -= (unsigned long)chunk;
    }

    close(binary_fd);
    chmod(binary_path, 0700);

    if (pipe(pipefd) != 0) return;

    pid_t child = fork();

    if (child == 0) {
        close(pipefd[0]);
        dup2(pipefd[1], STDOUT_FILENO);
        dup2(pipefd[1], STDERR_FILENO);
        close(pipefd[1]);

        execl(binary_path, "atorian-app", (char *)NULL);
        _exit(127);
    }

    if (child < 0) {
        close(pipefd[0]);
        close(pipefd[1]);
        return;
    }

    close(pipefd[1]);

    int flags = fcntl(pipefd[0], F_GETFL, 0);
    fcntl(pipefd[0], F_SETFL, flags | O_NONBLOCK);
    int child_finished = 0;
    int pipe_finished = 0;

    struct timespec start_time;
    clock_gettime(CLOCK_MONOTONIC, &start_time);

    while (!child_finished || !pipe_finished) {
        fd_set read_set;
        FD_ZERO(&read_set);
        FD_SET(pipefd[0], &read_set);

        struct timeval timeout = {0, 200000};
        int ready = select(pipefd[0] + 1, &read_set, NULL, NULL, &timeout);

        if (ready > 0 && FD_ISSET(pipefd[0], &read_set)) {
            char chunk[4096];
            ssize_t n = read(pipefd[0], chunk, sizeof(chunk));

            if (n > 0) {
                size_t available = MAX_OUTPUT_SIZE - output_length;
                size_t copy = (size_t)n < available
                    ? (size_t)n : available;

                if (copy > 0) {
                    memcpy(output + output_length, chunk, copy);
                    output_length += copy;
                }
            } else if (n == 0) {
                pipe_finished = 1;
            }
        }

        if (!child_finished) {
            int status;
            pid_t result = waitpid(child, &status, WNOHANG);

            if (result == child) {
                child_finished = 1;
                if (WIFEXITED(status)) {
                    exit_code = WEXITSTATUS(status);
                } else if (WIFSIGNALED(status)) {
                    exit_code = 128 + WTERMSIG(status);
                }
            }
        }

              struct timespec current_time;
        clock_gettime(CLOCK_MONOTONIC, &current_time);

        time_t elapsed_seconds =
            current_time.tv_sec - start_time.tv_sec;

        if (!child_finished &&
            elapsed_seconds >= RUN_TIMEOUT_SECONDS) {
            timed_out = 1;
            kill(child, SIGKILL);
            waitpid(child, NULL, 0);
            child_finished = 1;
            exit_code = 124;
        }
    }

    close(pipefd[0]);

    if (timed_out) {
        const char *message = "\nATORIAN: execution timed out.\n";
        size_t length = strlen(message);
        size_t available = MAX_OUTPUT_SIZE - output_length;
        size_t copy = length < available ? length : available;
        memcpy(output + output_length, message, copy);
        output_length += copy;
    }

    char response_header[64];
    int header_length = snprintf(
        response_header, sizeof(response_header),
        "ATORIAN-RESULT %d\n%lu\n",
        exit_code, (unsigned long)output_length
    );

    if (header_length > 0) {
        send_all(client, response_header, (size_t)header_length);
        if (output_length > 0) {
            send_all(client, output, output_length);
        }
    }

    unlink(binary_path);
}

int main(void) {
    int server_fd = socket(AF_INET, SOCK_STREAM, 0);
    if (server_fd < 0) {
        perror("socket");
        return 1;
    }

    int reuse = 1;
    setsockopt(server_fd, SOL_SOCKET, SO_REUSEADDR,
               &reuse, sizeof(reuse));

    struct sockaddr_in address;
    memset(&address, 0, sizeof(address));
    address.sin_family = AF_INET;
    address.sin_addr.s_addr = htonl(INADDR_ANY);
    address.sin_port = htons(PORT);

    if (bind(server_fd, (struct sockaddr *)&address,
             sizeof(address)) != 0) {
        perror("bind");
        close(server_fd);
        return 1;
    }

    if (listen(server_fd, 5) != 0) {
        perror("listen");
        close(server_fd);
        return 1;
    }

    printf("ATORIAN QNX Runtime Agent listening on port %d\n", PORT);
    fflush(stdout);

    while (1) {
        int client = accept(server_fd, NULL, NULL);
        if (client < 0) {
            if (errno == EINTR) continue;
            perror("accept");
            continue;
        }

        handle_client(client);
        close(client);
    }

    close(server_fd);
    return 0;
}
