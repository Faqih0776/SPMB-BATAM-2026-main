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
		fmt.Printf("❌ Gagal connect: %v\n", err)
		os.Exit(1)
	}

	var results []struct {
		ID     int
		Photos string
	}
	db.Table("ms_sekolah").Select("id, photos").Limit(10).Scan(&results)

	for _, res := range results {
		fmt.Printf("ID: %d, Photos: %s\n", res.ID, res.Photos)
	}
}
