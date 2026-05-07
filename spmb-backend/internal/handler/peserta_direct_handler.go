package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/database"
)

// GetPeserta godoc
// @Summary      Get all peserta from database
// @Description  Get list of all peserta from ps_spmb table
// @Tags         admin_super
// @Accept       json
// @Produce      json
// @Security     Bearer
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      401  {object}  map[string]interface{} "unauthorized"
// @Failure      403  {object}  map[string]interface{} "forbidden"
// @Router       /admin/super/get-peserta [get]
func GetPeserta(c *gin.Context) {
	// Check if user is superadmin
	roleInterface, exists := c.Get("role")
	if !exists || roleInterface.(string) != "superadmin" {
		c.JSON(http.StatusForbidden, gin.H{
			"status":  false,
			"message": "Akses ditolak. Hanya superadmin yang dapat mengakses endpoint ini",
		})
		return
	}

	// Query ps_spmb table directly
	query := `
		SELECT 
			id, idps, no_pendaftaran, nik, nama_lengkap, tempat_lahir, 
			tanggal_lahir, jenis_kelamin, idagama, alamat, idkelurahan,
			lat, long, nama_ayah, nik_ayah, pekerjaan_ayah, pendidikan_ayah,
			nama_ibu, nik_ibu, pekerjaan_ibu, pendidikan_ibu, kurang_mampu, khusus,
			complete_datadiri, complete_perwalian, complete_berkas,
			idsekolah1, idsekolah2, self_konfirmation, status_berkas,
			created_at, updated_at
		FROM ps_spmb
		ORDER BY created_at DESC
		LIMIT 100
	`

	type Peserta struct {
		ID                int      `json:"id"`
		IDPS              int      `json:"idps"`
		NoPendaftaran     string   `json:"no_pendaftaran"`
		NIK               string   `json:"nik"`
		NamaLengkap       string   `json:"nama_lengkap"`
		TempatLahir       string   `json:"tempat_lahir"`
		TanggalLahir      string   `json:"tanggal_lahir"`
		JenisKelamin      string   `json:"jenis_kelamin"`
		IDAgama           int      `json:"idagama"`
		Alamat            *string  `json:"alamat"`
		IDKelurahan       *int     `json:"idkelurahan"`
		Lat               *float64 `json:"lat"`
		Long              *float64 `json:"long"`
		NamaAyah          *string  `json:"nama_ayah"`
		NIKAyah           *string  `json:"nik_ayah"`
		PekerjaanAyah     *int     `json:"pekerjaan_ayah"`
		PendidikanAyah    *int     `json:"pendidikan_ayah"`
		NamaIbu           *string  `json:"nama_ibu"`
		NIKIbu            *string  `json:"nik_ibu"`
		PekerjaanIbu      *int     `json:"pekerjaan_ibu"`
		PendidikanIbu     *int     `json:"pendidikan_ibu"`
		KurangMampu       int      `json:"kurang_mampu"`
		Khusus            int      `json:"khusus"`
		CompleteDataDiri  int      `json:"complete_datadiri"`
		CompletePerwalian int      `json:"complete_perwalian"`
		CompleteBerkas    int      `json:"complete_berkas"`
		IDSekolah1        *int     `json:"idsekolah1"`
		IDSekolah2        *int     `json:"idsekolah2"`
		SelfKonfirmation  int      `json:"self_konfirmation"`
		StatusBerkas      string   `json:"status_berkas"`
		CreatedAt         string   `json:"created_at"`
		UpdatedAt         string   `json:"updated_at"`
	}

	var peserta []Peserta
	err := database.DB.WithContext(c.Request.Context()).Raw(query).Scan(&peserta).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengambil data peserta: " + err.Error(),
		})
		return

	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   peserta,
	})
}
