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

	// GET sekolah untuk dapat ID
	req, _ := http.NewRequest("GET", "http://localhost:8080/api/v1/admin/super/sekolah?jenjang=SD", nil)
	req.Header.Set("Authorization", "Bearer "+token)

	client := &http.Client{}
	resp, _ := client.Do(req)
	defer resp.Body.Close()

	body, _ = io.ReadAll(resp.Body)
	json.Unmarshal(body, &result)

	sekolahs := result["data"].([]interface{})
	firstSekolah := sekolahs[0].(map[string]interface{})
	sekolahID := int(firstSekolah["id"].(float64))

	fmt.Printf("✓ Got sekolah ID: %d\n", sekolahID)
	fmt.Printf("  Nama: %s\n\n", firstSekolah["nama_sekolah"])

	// Test EDIT
	fmt.Println("Testing EDIT sekolah...")
	editData := map[string]interface{}{
		"nama":    "Sekolah Test Edited " + fmt.Sprint(time.Now().Unix()),
		"jenjang": "SD",
		"kuota":   100,
		"alamat":  "Alamat edited",
	}
	jsonData, _ := json.Marshal(editData)

	req2, _ := http.NewRequest("PUT", fmt.Sprintf("http://localhost:8080/api/v1/admin/super/sekolah/%d", sekolahID), bytes.NewBuffer(jsonData))
	req2.Header.Set("Content-Type", "application/json")
	req2.Header.Set("Authorization", "Bearer "+token)

	resp2, _ := client.Do(req2)
	defer resp2.Body.Close()

	body2, _ := io.ReadAll(resp2.Body)
	fmt.Printf("Response: %s\n\n", string(body2))

	// Test TOGGLE STATUS
	fmt.Println("Testing TOGGLE STATUS...")
	toggleData := map[string]interface{}{"is_active": false}
	jsonData3, _ := json.Marshal(toggleData)

	req3, _ := http.NewRequest("PUT", fmt.Sprintf("http://localhost:8080/api/v1/admin/super/sekolah/%d", sekolahID), bytes.NewBuffer(jsonData3))
	req3.Header.Set("Content-Type", "application/json")
	req3.Header.Set("Authorization", "Bearer "+token)

	resp3, _ := client.Do(req3)
	defer resp3.Body.Close()

	body3, _ := io.ReadAll(resp3.Body)
	fmt.Printf("Response (toggle to nonaktif): %s\n", string(body3))

	time.Sleep(1 * time.Second)

	// Toggle back
	toggleData2 := map[string]interface{}{"is_active": true}
	jsonData4, _ := json.Marshal(toggleData2)

	req4, _ := http.NewRequest("PUT", fmt.Sprintf("http://localhost:8080/api/v1/admin/super/sekolah/%d", sekolahID), bytes.NewBuffer(jsonData4))
	req4.Header.Set("Content-Type", "application/json")
	req4.Header.Set("Authorization", "Bearer "+token)

	resp4, _ := client.Do(req4)
	defer resp4.Body.Close()

	body4, _ := io.ReadAll(resp4.Body)
	fmt.Printf("Response (toggle back to aktif): %s\n\n", string(body4))

	// Test DELETE tidak perlu dilakukan karena akan menghapus data
	fmt.Println("✓ All tests completed!")
}
