
#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include <errno.h>
#include <string.h>

#define NUM_THREADS 3

/* Structure to pass arguments and track status per worker */
typedef struct {
    int worker_id;
    int worker_status; /* EOK on success, or an error code */
} worker_arg_t;

/* Global mutex and shared counter */
pthread_mutex_t count_mutex;
int shared_counter = 0;

void *worker_function(void *arg)
{
    worker_arg_t *warg = (worker_arg_t *)arg;
    int rc;

    rc = pthread_mutex_lock(&count_mutex);
    if (rc != EOK) {
        fprintf(stderr,
                "Worker %d: pthread_mutex_lock failed: %s\n",
                warg->worker_id, strerror(rc));
        warg->worker_status = rc;
        return NULL;
    }

    /* Critical section */
    shared_counter++;

    printf("Worker %d incremented counter to %d\n",
           warg->worker_id, shared_counter);

    rc = pthread_mutex_unlock(&count_mutex);
    if (rc != EOK) {
        fprintf(stderr,
                "Worker %d: pthread_mutex_unlock failed: %s\n",
                warg->worker_id, strerror(rc));
        warg->worker_status = rc;
        return NULL;
    }

    warg->worker_status = EOK;
    return NULL;
}

int main(void)
{
    pthread_t threads[NUM_THREADS];
    worker_arg_t worker_args[NUM_THREADS];

    int thread_created[NUM_THREADS];
    int thread_joined[NUM_THREADS];

    int rc;
    int i;
    int creation_failed = 0;
    int all_joins_successful = 1;
    int all_workers_successful = 1;
    int destroy_rc;

    /* Initialize tracking arrays */
    for (i = 0; i < NUM_THREADS; i++) {
        thread_created[i] = 0;
        thread_joined[i] = 0;

        worker_args[i].worker_id = i + 1;
        worker_args[i].worker_status = EOK;
    }

    /* Initialize mutex */
    rc = pthread_mutex_init(&count_mutex, NULL);
    if (rc != EOK) {
        fprintf(stderr,
                "pthread_mutex_init failed: %s\n",
                strerror(rc));
        return EXIT_FAILURE;
    }

    /* Create worker threads */
    for (i = 0; i < NUM_THREADS; i++) {
        rc = pthread_create(
            &threads[i],
            NULL,
            worker_function,
            &worker_args[i]
        );

        if (rc != EOK) {
            fprintf(stderr,
                    "pthread_create failed for thread %d: %s\n",
                    i + 1, strerror(rc));

            creation_failed = 1;
            break;
        }

        thread_created[i] = 1;
    }

    /* Join every successfully created thread */
    for (i = 0; i < NUM_THREADS; i++) {
        if (thread_created[i]) {
            rc = pthread_join(threads[i], NULL);

            if (rc == EOK) {
                thread_joined[i] = 1;
            } else {
                fprintf(stderr,
                        "pthread_join failed for thread %d: %s\n",
                        i + 1, strerror(rc));

                all_joins_successful = 0;
            }
        }
    }

    /* Inspect worker status only after successful joins */
    for (i = 0; i < NUM_THREADS; i++) {
        if (thread_joined[i]) {
            if (worker_args[i].worker_status != EOK) {
                fprintf(stderr,
                        "Worker %d reported failure: %s\n",
                        i + 1,
                        strerror(worker_args[i].worker_status));

                all_workers_successful = 0;
            }
        }
    }

    /* Destroy mutex only when cleanup is safe */
    if (!all_joins_successful) {
        fprintf(stderr,
                "Skipping mutex destruction due to thread join failures.\n");
    } else if (!all_workers_successful) {
        fprintf(stderr,
                "Skipping mutex destruction due to worker failures.\n");
    } else {
        destroy_rc = pthread_mutex_destroy(&count_mutex);

        if (destroy_rc != EOK) {
            fprintf(stderr,
                    "pthread_mutex_destroy failed: %s\n",
                    strerror(destroy_rc));

            return EXIT_FAILURE;
        }

        printf("Mutex destroyed successfully.\n");
        printf("Final shared counter: %d\n", shared_counter);
    }

    if (creation_failed ||
        !all_joins_successful ||
        !all_workers_successful) {
        return EXIT_FAILURE;
    }

    return EXIT_SUCCESS;
}
