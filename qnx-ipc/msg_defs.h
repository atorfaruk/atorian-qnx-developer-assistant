#ifndef MSG_DEFS_H
#define MSG_DEFS_H

#include <stdint.h>
#include <sys/iomsg.h>

#define MSG_TYPE_NORMAL   (_IO_MAX + 1)
#define MSG_TYPE_SHUTDOWN (_IO_MAX + 2)

#define SERVER_CHANNEL_NAME "atorian_ipc"

typedef struct {
    uint16_t type;
    int32_t value;
} app_msg_t;

typedef struct {
    uint16_t type;
    int32_t status;
    int32_t result;
} app_reply_t;

#endif