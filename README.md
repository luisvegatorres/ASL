# Exploring Other Languages With Docker

Each program prints `Hello ASL!` and today's UTC date. Run the commands below from the repository root.

## Go

Build the image and open a shell inside a new container.

```sh
docker build -t asl-go ./go
docker run --rm -it asl-go sh
```

Compile and run the program inside the container.

```sh
go build -o hello hello.go
./hello
exit
```

## C

```sh
docker build -t asl-c ./c
docker run --rm -it asl-c sh
```

In the container shell, run the compiler and execute the program.

```sh
gcc -std=c17 -Wall -Wextra -o hello hello.c
./hello
exit
```

## Python

```sh
docker build -t asl-python ./python
docker run --rm asl-python
```
