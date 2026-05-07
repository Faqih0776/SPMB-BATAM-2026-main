package main

import (
	"fmt"
	"log"

	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

type AdminUser struct {
	ID        int
	Username  string
	Email     string
	Role      string
	SekolahID *int
}

func main() {
	dsn := "spmb:spmb@tcp(103.144.46.206:3306)/spmb?charset=utf8mb4&parseTime=True&loc=Local"
	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal(err)
	}

	var admins []AdminUser
	db.Table("admin_users").Find(&admins)
	fmt.Println("Admin users:")
	for _, a := range admins {
		sekolahIDStr := "NULL"
		if a.SekolahID != nil {
			sekolahIDStr = fmt.Sprintf("%d", *a.SekolahID)
		}
		fmt.Printf("  ID: %d, Username: %s, Role: %s, SekolahID: %s\n", a.ID, a.Username, a.Role, sekolahIDStr)
	}
}
