package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"
)

const (
	baseURL  = "http://localhost:8080/api/v1/admin/super"
	authURL  = "http://localhost:8080/api/v1/admin/auth/login"
	username = "superadmin"
	password = "superadmin123" // Password yang baru di-reset
)

// Colors
const (
	ColorReset  = "\033[0m"
	ColorRed    = "\033[31m"
	ColorGreen  = "\033[32m"
	ColorYellow = "\033[33m"
)

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type LoginResponse struct {
	Status bool   `json:"status"`
	Token  string `json:"token"`
	Data   struct {
		Token string `json:"token"`
	} `json:"data"`
}

type CreateSekolahRequest struct {
	Nama    string `json:"nama"`
	Jenjang string `json:"jenjang"`
	Kuota   int    `json:"kuota"`
	Alamat  string `json:"alamat"`
}

type APIResponse struct {
	Status  bool   `json:"status"`
	Message string `json:"message"`
	Data    []struct {
		ID   int    `json:"id"`
		Nama string `json:"nama_sekolah"`
	} `json:"data"`
	Count int `json:"count"`
}

var token string

func printSuccess(msg string) {
	fmt.Printf("%s✓ %s%s\n", ColorGreen, msg, ColorReset)
}

func printError(msg string) {
	fmt.Printf("%s✗ %s%s\n", ColorRed, msg, ColorReset)
}

func printInfo(msg string) {
	fmt.Printf("%sℹ %s%s\n", ColorYellow, msg, ColorReset)
}

func login() error {
	printInfo("Login sebagai admin...")

	reqBody := LoginRequest{
		Username: username,
		Password: password,
	}

	jsonData, err := json.Marshal(reqBody)
	if err != nil {
		return err
	}

	resp, err := http.Post(authURL, "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)

	var loginResp LoginResponse
	if err := json.Unmarshal(body, &loginResp); err != nil {
		printError("Gagal parse response")
		fmt.Println("Response:", string(body))
		return err
	}

	if !loginResp.Status {
		printError("Login gagal")
		fmt.Println("Response:", string(body))
		return fmt.Errorf("login failed")
	}

	// Use token from data field if available, otherwise use top-level token
	if loginResp.Data.Token != "" {
		token = loginResp.Data.Token
	} else if loginResp.Token != "" {
		token = loginResp.Token
	} else {
		printError("Login gagal - token tidak ditemukan")
		fmt.Println("Response:", string(body))
		return fmt.Errorf("no token in response")
	}
	printSuccess("Login berhasil!")
	fmt.Printf("Token: %s...\n\n", token[:50])

	return nil
}

func testGetSekolah(jenjang string) error {
	printInfo(fmt.Sprintf("Test GET sekolah (jenjang: %s)...", jenjang))

	req, err := http.NewRequest("GET", fmt.Sprintf("%s/sekolah?jenjang=%s", baseURL, jenjang), nil)
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)

	var apiResp APIResponse
	if err := json.Unmarshal(body, &apiResp); err != nil {
		printError("Gagal parse response")
		return err
	}

	if apiResp.Status {
		printSuccess(fmt.Sprintf("GET sekolah %s berhasil! Total: %d sekolah", jenjang, apiResp.Count))
	} else {
		printError(fmt.Sprintf("GET sekolah %s gagal", jenjang))
	}

	fmt.Println()
	return nil
}

func testCreateSekolah() (int, error) {
	printInfo("Test CREATE sekolah baru...")

	nama := fmt.Sprintf("Sekolah Test %d", time.Now().Unix())
	reqBody := CreateSekolahRequest{
		Nama:    nama,
		Jenjang: "SD",
		Kuota:   50,
		Alamat:  "Jalan Test No. 123",
	}

	jsonData, err := json.Marshal(reqBody)
	if err != nil {
		return 0, err
	}

	req, err := http.NewRequest("POST", fmt.Sprintf("%s/sekolah", baseURL), bytes.NewBuffer(jsonData))
	if err != nil {
		return 0, err
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	fmt.Println("Response:", string(body))

	var result map[string]interface{}
	if err := json.Unmarshal(body, &result); err != nil {
		printError("Gagal parse response")
		return 0, err
	}

	if status, ok := result["status"].(bool); ok && status {
		printSuccess("CREATE sekolah berhasil!")
		fmt.Printf("Nama: %s\n", nama)

		// Try to get ID from data if available
		if data, ok := result["data"].(map[string]interface{}); ok {
			if id, ok := data["id"].(float64); ok {
				fmt.Printf("Sekolah ID: %d\n\n", int(id))
				return int(id), nil
			}
		}
	} else {
		printError("CREATE sekolah gagal")
	}

	fmt.Println()
	return 0, fmt.Errorf("create failed")
}

func testEditSekolah(sekolahID int) error {
	if sekolahID == 0 {
		printError("Tidak ada sekolah ID untuk di-edit")
		return nil
	}

	printInfo(fmt.Sprintf("Test EDIT sekolah ID: %d...", sekolahID))

	nama := fmt.Sprintf("Sekolah Test Edited %d", time.Now().Unix())
	reqBody := CreateSekolahRequest{
		Nama:    nama,
		Jenjang: "SD",
		Kuota:   100,
		Alamat:  "Alamat sudah di-update",
	}

	jsonData, err := json.Marshal(reqBody)
	if err != nil {
		return err
	}

	req, err := http.NewRequest("PUT", fmt.Sprintf("%s/sekolah/%d", baseURL, sekolahID), bytes.NewBuffer(jsonData))
	if err != nil {
		return err
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	fmt.Println("Response:", string(body))

	var result map[string]interface{}
	if err := json.Unmarshal(body, &result); err != nil {
		printError("Gagal parse response")
		return err
	}

	if status, ok := result["status"].(bool); ok && status {
		printSuccess("EDIT sekolah berhasil!")
		fmt.Printf("Nama baru: %s\n", nama)
		fmt.Printf("Kuota baru: 100\n\n")
	} else {
		printError("EDIT sekolah gagal")
	}

	fmt.Println()
	return nil
}

func testToggleStatus(sekolahID int) error {
	if sekolahID == 0 {
		printError("Tidak ada sekolah ID untuk toggle status")
		return nil
	}

	printInfo(fmt.Sprintf("Test TOGGLE STATUS sekolah ID: %d...", sekolahID))

	// Toggle ke nonaktif
	reqBody := map[string]interface{}{
		"is_active": false,
	}

	jsonData, _ := json.Marshal(reqBody)

	req, _ := http.NewRequest("PUT", fmt.Sprintf("%s/sekolah/%d", baseURL, sekolahID), bytes.NewBuffer(jsonData))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, _ := client.Do(req)
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()

	fmt.Println("Response:", string(body))

	var result map[string]interface{}
	json.Unmarshal(body, &result)

	if status, ok := result["status"].(bool); ok && status {
		printSuccess("TOGGLE STATUS berhasil (menjadi nonaktif)!")

		// Toggle kembali ke aktif
		time.Sleep(1 * time.Second)

		reqBody2 := map[string]interface{}{
			"is_active": true,
		}
		jsonData2, _ := json.Marshal(reqBody2)

		req2, _ := http.NewRequest("PUT", fmt.Sprintf("%s/sekolah/%d", baseURL, sekolahID), bytes.NewBuffer(jsonData2))
		req2.Header.Set("Content-Type", "application/json")
		req2.Header.Set("Authorization", "Bearer "+token)

		resp2, _ := client.Do(req2)
		body2, _ := io.ReadAll(resp2.Body)
		resp2.Body.Close()

		var result2 map[string]interface{}
		json.Unmarshal(body2, &result2)

		if status2, ok := result2["status"].(bool); ok && status2 {
			printSuccess("Status berhasil dikembalikan ke AKTIF")
		}
	} else {
		printError("TOGGLE STATUS gagal")
	}

	fmt.Println()
	return nil
}

func testDeleteSekolah(sekolahID int) error {
	if sekolahID == 0 {
		printError("Tidak ada sekolah ID untuk di-delete")
		return nil
	}

	printInfo(fmt.Sprintf("Test DELETE sekolah ID: %d...", sekolahID))

	req, err := http.NewRequest("DELETE", fmt.Sprintf("%s/sekolah/%d", baseURL, sekolahID), nil)
	if err != nil {
		return err
	}

	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	fmt.Println("Response:", string(body))

	var result map[string]interface{}
	if err := json.Unmarshal(body, &result); err != nil {
		printError("Gagal parse response")
		return err
	}

	if status, ok := result["status"].(bool); ok && status {
		printSuccess("DELETE sekolah berhasil!")
	} else {
		printError("DELETE sekolah gagal")
	}

	fmt.Println()
	return nil
}

func testSearchSekolah() error {
	printInfo("Test SEARCH/FILTER sekolah...")

	req, _ := http.NewRequest("GET", fmt.Sprintf("%s/sekolah?jenjang=SD", baseURL), nil)
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, _ := client.Do(req)
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()

	fmt.Println("Response:", string(body)[:300])

	var apiResp APIResponse
	json.Unmarshal(body, &apiResp)

	if apiResp.Status {
		printSuccess("Filter data berhasil bekerja (ini dasar dari search)")
	} else {
		printError("Filter data gagal")
	}

	fmt.Println()
	return nil
}

func main() {
	fmt.Println("=========================================")
	fmt.Println("      TEST SEMUA OPERASI SEKOLAH")
	fmt.Println("=========================================")
	fmt.Println()

	// 1. Login
	if err := login(); err != nil {
		printError("Gagal login. Exiting...")
		os.Exit(1)
	}

	time.Sleep(2 * time.Second)

	// 2. Test GET Sekolah
	fmt.Println("=========================================")
	fmt.Println("     1. TEST GET SEKOLAH")
	fmt.Println("=========================================")
	testGetSekolah("SD")
	testGetSekolah("SMP")

	time.Sleep(2 * time.Second)

	// 3. Test CREATE Sekolah
	fmt.Println("=========================================")
	fmt.Println("     2. TEST CREATE SEKOLAH")
	fmt.Println("=========================================")
	sekolahID, _ := testCreateSekolah()

	time.Sleep(2 * time.Second)

	// 4. Test EDIT Sekolah
	fmt.Println("=========================================")
	fmt.Println("     3. TEST EDIT SEKOLAH")
	fmt.Println("=========================================")
	testEditSekolah(sekolahID)

	time.Sleep(2 * time.Second)

	// 5. Test TOGGLE STATUS
	fmt.Println("=========================================")
	fmt.Println("     4. TEST TOGGLE STATUS")
	fmt.Println("=========================================")
	testToggleStatus(sekolahID)

	time.Sleep(2 * time.Second)

	// 6. Test DELETE Sekolah
	fmt.Println("=========================================")
	fmt.Println("     5. TEST DELETE SEKOLAH")
	fmt.Println("=========================================")
	testDeleteSekolah(sekolahID)

	time.Sleep(2 * time.Second)

	// 7. Test SEARCH
	fmt.Println("=========================================")
	fmt.Println("     6. TEST SEARCH/FILTER")
	fmt.Println("=========================================")
	testSearchSekolah()

	fmt.Println("=========================================")
	fmt.Println("      SEMUA TEST SELESAI!")
	fmt.Println("=========================================")
}
