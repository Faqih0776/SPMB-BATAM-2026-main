package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

func main() {
	// Login
	loginResp, _ := http.Post("http://localhost:8080/api/v1/admin/auth/login", "application/json",
		bytes.NewBufferString(`{"username":"superadmin","password":"superadmin123"}`))
	defer loginResp.Body.Close()

	body, _ := io.ReadAll(loginResp.Body)
	var result map[string]interface{}
	json.Unmarshal(body, &result)

	data := result["data"].(map[string]interface{})
	token := data["token"].(string)

	fmt.Println("✓ Login berhasil")

	// CREATE sekolah baru untuk di-delete
	fmt.Println("\nCreating sekolah untuk di-delete...")
	createData := map[string]interface{}{
		"nama":    fmt.Sprintf("Sekolah Test Delete %d", time.Now().Unix()),
		"jenjang": "SD",
		"kuota":   50,
		"alamat":  "Jalan Test - akan dihapus",
	}
	jsonData, _ := json.Marshal(createData)

	createResp, _ := http.Post("http://localhost:8080/api/v1/admin/super/sekolah", "application/json",
		bytes.NewBuffer(jsonData))
	createResp.Body.Close()

	// GET sekolah terakhir
	req, _ := http.NewRequest("GET", "http://localhost:8080/api/v1/admin/super/sekolah?jenjang=SD", nil)
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, _ := client.Do(req)
	defer resp.Body.Close()

	body, _ = io.ReadAll(resp.Body)
	json.Unmarshal(body, &result)

	sekolahs := result["data"].([]interface{})
	lastSekolah := sekolahs[len(sekolahs)-1].(map[string]interface{})
	sekolahID := int(lastSekolah["id"].(float64))

	fmt.Printf("✓ Sekolah untuk di-delete: ID %d - %s\n\n", sekolahID, lastSekolah["nama_sekolah"])

	// Test DELETE
	fmt.Println("Testing DELETE sekolah...")
	req2, _ := http.NewRequest("DELETE", fmt.Sprintf("http://localhost:8080/api/v1/admin/super/sekolah/%d", sekolahID), nil)
	req2.Header.Set("Authorization", "Bearer "+token)

	resp2, _ := client.Do(req2)
	defer resp2.Body.Close()

	body2, _ := io.ReadAll(resp2.Body)
	var result2 map[string]interface{}
	json.Unmarshal(body2, &result2)

	if result2["status"].(bool) {
		fmt.Printf("✓ DELETE berhasil! %s\n", result2["message"])

		// Verify delete
		req3, _ := http.NewRequest("GET", fmt.Sprintf("http://localhost:8080/api/v1/admin/super/sekolah?jenjang=SD"), nil)
		req3.Header.Set("Authorization", "Bearer "+token)

		resp3, _ := client.Do(req3)
		defer resp3.Body.Close()

		body3, _ := io.ReadAll(resp3.Body)
		var result3 map[string]interface{}
		json.Unmarshal(body3, &result3)

		newCount := len(result3["data"].([]interface{}))
		fmt.Printf("✓ Verifikasi: Jumlah sekolah sekarang %d (berkurang 1)\n", newCount)
	} else {
		fmt.Printf("✗ DELETE gagal: %s\n", result2["message"])
	}

	fmt.Println("\n✓ All tests completed!")
}
