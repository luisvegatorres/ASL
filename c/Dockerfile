FROM gcc:14
WORKDIR /app
COPY hello.c .
RUN gcc -std=c17 -Wall -Wextra -o hello hello.c
CMD ["./hello"]
