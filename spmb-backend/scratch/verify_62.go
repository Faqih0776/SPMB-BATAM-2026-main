package main

import (
	"fmt"
	"log"
	"os"

	"github.com/joho/godotenv"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

func main() {
	godotenv.Load(".env")
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		os.Getenv("DB_USER"),
		os.Getenv("DB_PASSWORD"),
		os.Getenv("DB_HOST"),
		os.Getenv("DB_PORT"),
		os.Getenv("DB_NAME"),
	)

	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal(err)
	}

	fmt.Println("--- Verifying User ID 62 ---")
	var user struct {
		ID      int
		NIK     string
		Jenjang string
		Active  int
	}

	err = db.Table("auth_users").Where("id = ?", 62).First(&user).Error
	if err != nil {
		fmt.Printf("Error finding user 62: %v\n", err)
		
		fmt.Println("\n--- Listing Last 5 Users instead ---")
		var users []struct {
			ID  int
			NIK string
		}
		db.Table("auth_users").Order("id DESC").Limit(5).Scan(&users)
		for _, u := range users {
			fmt.Printf("ID: %d | NIK: %s\n", u.ID, u.NIK)
		}
	} else {
		fmt.Printf("ID: %d | NIK: %s | Jenjang: %s | Active: %d\n", user.ID, user.NIK, user.Jenjang, user.Active)
	}
}
