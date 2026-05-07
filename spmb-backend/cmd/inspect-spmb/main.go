package main

import (
	"fmt"
	"os"

	"github.com/spmb/backend/internal/database"
)

func main() {
	dbCfg := &database.Config{
		Host:     "103.144.46.206",
		Port:     "3306",
		User:     "spmb",
		Password: "spmb",
		Database: "spmb",
	}

	db, err := database.Connect(dbCfg)
	if err != nil {
		fmt.Printf("❌ Gagal connect ke database: %v\n", err)
		os.Exit(1)
	}

	var columns []struct {
		ColumnName string `gorm:"column:COLUMN_NAME"`
	}
	db.Raw("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = 'spmb' AND TABLE_NAME = 'ps_spmb' ORDER BY ORDINAL_POSITION").Scan(&columns)

	fmt.Println("All columns in ps_spmb:")
	for _, col := range columns {
		fmt.Printf("  - %s\n", col.ColumnName)
	}
}
