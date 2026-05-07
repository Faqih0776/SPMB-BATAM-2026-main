package main

import (
	"fmt"

	"golang.org/x/crypto/bcrypt"
)

func main() {
	// The hash we inserted into the database
	hashFromDB := "$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYzW5qJ/l9QK"
	password := "SuperAdmin123!"

	// Try to verify the password
	err := bcrypt.CompareHashAndPassword([]byte(hashFromDB), []byte(password))
	if err != nil {
		fmt.Printf("❌ Password verification FAILED: %v\n", err)
		fmt.Printf("\n📋 Hash from DB: %s\n", hashFromDB)
		fmt.Printf("📋 Password: %s\n", password)
		fmt.Println("\n🔧 Let's generate a new hash for this password...")

		// Generate a new hash for this password
		newHash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if err != nil {
			fmt.Printf("❌ Error generating hash: %v\n", err)
		} else {
			fmt.Printf("✅ New hash generated: %s\n", string(newHash))

			// Verify with the new hash
			err = bcrypt.CompareHashAndPassword(newHash, []byte(password))
			if err != nil {
				fmt.Printf("❌ Verification with new hash FAILED: %v\n", err)
			} else {
				fmt.Printf("✅ Verification with new hash SUCCESS\n")
			}
		}
	} else {
		fmt.Printf("✅ Password verification SUCCESS\n")
		fmt.Printf("📋 Hash: %s\n", hashFromDB)
		fmt.Printf("📋 Password: %s\n", password)
	}
}
