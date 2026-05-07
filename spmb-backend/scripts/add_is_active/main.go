package main

import (
	"database/sql"
	"fmt"
	"log"

	_ "github.com/go-sql-driver/mysql"
)

func main() {
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s",
		"spmb", "spmb", "103.144.46.206", "3306", "spmb")

	db, err := sql.Open("mysql", dsn)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	_, err = db.Exec("ALTER TABLE ms_berkas ADD COLUMN is_active BOOLEAN DEFAULT TRUE")
	if err != nil {
		fmt.Printf("Error (might already exist): %v\n", err)
	} else {
		fmt.Println("Column is_active added successfully")
	}
}
