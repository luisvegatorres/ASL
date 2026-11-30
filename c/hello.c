#include <stdio.h>
#include <time.h>

int main(void) {
    time_t now = time(NULL);
    if (now == (time_t)-1) {
        return 1;
    }

    struct tm *today = gmtime(&now);
    char date[11];
    if (today == NULL || strftime(date, sizeof date, "%Y-%m-%d", today) == 0) {
        return 1;
    }

    puts("Hello ASL!");
    puts(date);
    return 0;
}
