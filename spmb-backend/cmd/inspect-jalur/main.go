package main

import (
	"fmt"
	"log"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

func main() {
	dsn := "spmb:spmb@tcp(103.144.46.206:3306)/spmb?charset=utf8mb4&parseTime=True&loc=Local"
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	fmt.Println("✓ Connected")

	type Column struct {
		Field   string
		Type    string
		Null    string
		Key     string
		Default *string
		Extra   string
	}

	var columns []Column
	db.Raw("DESCRIBE ms_jalurspmb").Scan(&columns)

	fmt.Println("Table ms_jalurspmb schema:")
	for _, col := range columns {
		fmt.Printf("%+v\n", col)
	}
}
