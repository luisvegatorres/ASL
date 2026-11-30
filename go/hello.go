package main

import (
	"fmt"
	"time"
)

func main() {
	fmt.Println("Hello ASL!")
	fmt.Println(time.Now().UTC().Format("2006-01-02"))
}
