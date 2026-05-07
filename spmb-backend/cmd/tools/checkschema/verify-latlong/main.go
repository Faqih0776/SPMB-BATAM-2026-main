package main

import (
	"fmt"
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

	db, _ := database.Connect(dbCfg)

	type SekolahInfo struct {
		ID          int      `gorm:"column:id"`
		NamaSekolah string   `gorm:"column:nama_sekolah"`
		Lat         *float64 `gorm:"column:lat"`
		Long        *float64 `gorm:"column:long"`
		NoTelp      *string  `gorm:"column:no_telp"`
		Alamat      *string  `gorm:"column:alamat"`
	}

	var sekolah SekolahInfo
	db.Table("ms_sekolah").Where("nama_sekolah = ?", "SD Test LatLong").First(&sekolah)

	fmt.Println("=== DATA DI DATABASE ===")
	fmt.Printf("ID: %d\n", sekolah.ID)
	fmt.Printf("Nama: %s\n", sekolah.NamaSekolah)
	fmt.Printf("Alamat: %s\n", derefString(sekolah.Alamat))
	if sekolah.Lat != nil {
		fmt.Printf("Lat: %f ✓\n", *sekolah.Lat)
	} else {
		fmt.Printf("Lat: NULL ✗\n")
	}
	if sekolah.Long != nil {
		fmt.Printf("Long: %f ✓\n", *sekolah.Long)
	} else {
		fmt.Printf("Long: NULL ✗\n")
	}
	if sekolah.NoTelp != nil {
		fmt.Printf("No Telp: %s ✓\n", *sekolah.NoTelp)
	} else {
		fmt.Printf("No Telp: NULL ✗\n")
	}
}

func derefString(s *string) string {
	if s == nil {
		return "NULL"
	}
	return *s
}
