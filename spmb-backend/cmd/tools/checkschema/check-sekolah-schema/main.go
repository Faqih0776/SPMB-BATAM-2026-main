package main

import (
	"fmt"
	"github.com/spmb/backend/internal/database"
	"os"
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
		fmt.Printf("❌ Gagal connect: %v\n", err)
		os.Exit(1)
	}

	type ColumnInfo struct {
		ColumnName string `gorm:"column:Column_Name"`
		DataType   string `gorm:"column:Data_Type"`
	}

	var columns []ColumnInfo
	err = db.Raw(`
		SELECT COLUMN_NAME as Column_Name, DATA_TYPE as Data_Type
		FROM INFORMATION_SCHEMA.COLUMNS 
		WHERE TABLE_SCHEMA = 'spmb' AND TABLE_NAME = 'ms_sekolah'
		ORDER BY ORDINAL_POSITION
	`).Scan(&columns).Error

	if err != nil {
		fmt.Printf("❌ Error: %v\n", err)
		os.Exit(1)
	}

	fmt.Println("Kolom-kolom dalam tabel 'ms_sekolah':")
	fmt.Println("=========================================")
	for _, col := range columns {
		fmt.Printf("  %-20s %s\n", col.ColumnName, col.DataType)
	}
}
