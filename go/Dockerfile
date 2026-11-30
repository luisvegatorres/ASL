FROM golang:1.25-alpine
WORKDIR /app
COPY hello.go .
RUN go build -o hello hello.go
CMD ["./hello"]
