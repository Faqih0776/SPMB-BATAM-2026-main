package handler

import (
	"fmt"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
)

// SekolahHandler adalah handler untuk operasi sekolah
type SekolahHandler struct {
	sekolahService service.SekolahService
}

// NewSekolahHandler membuat SekolahHandler baru
func NewSekolahHandler(sekolahService service.SekolahService) *SekolahHandler {
	return &SekolahHandler{
		sekolahService: sekolahService,
	}
}

// GetAllSekolah godoc
// @Summary      Get all schools
// @Description  Get list of schools by jenjang (SD/SMP)
// @Tags         sekolah
// @Accept       json
// @Produce      json
// @Param        jenjang query string true "Jenjang (SD/SMP)"
// @Success      200  {object}  object{status=bool,data=[]models.Sekolah,count=int} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /sekolah [get]
func (h *SekolahHandler) GetAllSekolah(c *gin.Context) {
	// 1. Get jenjang and search dari query parameter
	jenjang := c.Query("jenjang")
	search := c.Query("search")

	// 2. Call service
	sekolahs, err := h.sekolahService.GetAllSekolah(c.Request.Context(), jenjang, search)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan sekolah: " + err.Error(),
		})
		return
	}

	// 3. Return response
	if sekolahs == nil {
		sekolahs = []*models.Sekolah{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   sekolahs,
		"count":  len(sekolahs),
	})
}

// GetSekolahByID godoc
// @Summary      Get school by ID
// @Description  Get detailed information about a specific school
// @Tags         sekolah
// @Accept       json
// @Produce      json
// @Param        id   path      int  true  "School ID"
// @Success      200  {object}  object{status=bool,data=models.Sekolah} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      404  {object}  map[string]interface{} "not found"
// @Router       /sekolah/{id} [get]
func (h *SekolahHandler) GetSekolahByID(c *gin.Context) {
	// 1. Get ID dari URL parameter
	id := c.Param("id")
	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah diperlukan",
		})
		return
	}

	// 2. Convert ID to int
	idInt := 0
	if _, err := fmt.Sscanf(id, "%d", &idInt); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	// 3. Call service
	sekolah, err := h.sekolahService.GetSekolahByID(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{
			"status":  false,
			"message": "Sekolah tidak ditemukan",
		})
		return
	}

	// 4. Return response
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   sekolah,
	})
}

// GetSekolahByKelurahan godoc
// @Summary      Get schools by kelurahan
// @Description  Get list of schools in a specific kelurahan
// @Tags         sekolah
// @Accept       json
// @Produce      json
// @Param        id      path      int     true  "Kelurahan ID"
// @Param        jenjang query     string  true  "Jenjang (SD/SMP)"
// @Success      200  {object}  object{status=bool,data=[]models.Sekolah,count=int} "success"
// @Failure      400     {object}  map[string]interface{} "bad request"
// @Router       /sekolah/kelurahan/{id} [get]
func (h *SekolahHandler) GetSekolahByKelurahan(c *gin.Context) {
	// 1. Get ID kelurahan dari URL parameter
	id := c.Param("id")
	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID kelurahan diperlukan",
		})
		return
	}

	// 2. Get jenjang dari query parameter
	jenjang := c.Query("jenjang")
	if jenjang == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Parameter jenjang diperlukan (SD/SMP)",
		})
		return
	}

	// 3. Convert ID to int
	idInt := 0
	if _, err := fmt.Sscanf(id, "%d", &idInt); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID kelurahan tidak valid",
		})
		return
	}

	// 4. Call service
	sekolahs, err := h.sekolahService.GetSekolahByKelurahan(c.Request.Context(), idInt, jenjang)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan sekolah: " + err.Error(),
		})
		return
	}

	// 5. Return response
	if sekolahs == nil {
		sekolahs = []*models.Sekolah{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   sekolahs,
		"count":  len(sekolahs),
	})
}

// GetRecommendedSchools godoc
// @Summary      Get recommended schools
// @Description  Get recommended schools based on location (lat/long)
// @Tags         sekolah
// @Accept       json
// @Produce      json
// @Param        lat     query     number  true  "Latitude"
// @Param        long    query     number  true  "Longitude"
// @Param        jenjang query     string  true  "Jenjang (SD/SMP)"
// @Param        id_kelurahan query int    false "ID Kelurahan (filter by irisan)"
// @Success      200  {object}  object{status=bool,data=[]models.Sekolah,count=int} "success"
// @Failure      400     {object}  map[string]interface{} "bad request"
// @Router       /sekolah/recommend [get]
func (h *SekolahHandler) GetRecommendedSchools(c *gin.Context) {
	// 1. Get parameters dari query
	latStr := c.Query("lat")
	longStr := c.Query("long")
	jenjang := c.Query("jenjang")
	search := c.Query("search")
	idKelurahanStr := c.Query("id_kelurahan")
	idJalurStr := c.Query("id_jalur")

	if latStr == "" || longStr == "" || jenjang == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Parameter lat, long, dan jenjang diperlukan",
		})
		return
	}

	// 2. Parse lat/long
	lat, err := strconv.ParseFloat(latStr, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Latitude tidak valid",
		})
		return
	}

	long, err := strconv.ParseFloat(longStr, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Longitude tidak valid",
		})
		return
	}

	var idKelurahan *int
	if idKelurahanStr != "" {
		if id, err := strconv.Atoi(idKelurahanStr); err == nil {
			idKelurahan = &id
		}
	}

	idJalur := 0
	if idJalurStr != "" {
		idJalur, _ = strconv.Atoi(idJalurStr)
	}

	// 3. Call service
	sekolahs, err := h.sekolahService.GetRecommendedSchools(c.Request.Context(), lat, long, jenjang, search, idKelurahan, idJalur)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan rekomendasi: " + err.Error(),
		})
		return
	}

	// 4. Return response
	if sekolahs == nil {
		sekolahs = []*models.SekolahDistance{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   sekolahs,
		"count":  len(sekolahs),
	})
}

// GetSekolahZones godoc
// @Summary      Get school zones
// @Description  Get zone information for a specific school
// @Tags         sekolah
// @Accept       json
// @Produce      json
// @Param        id   path      int  true  "School ID"
// @Success      200  {object}  object{status=bool,data=[]models.SekolahPathQuota,count=int} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /sekolah/{id}/zones [get]
func (h *SekolahHandler) GetSekolahZones(c *gin.Context) {
	// 1. Get ID sekolah dari URL parameter
	id := c.Param("id")
	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah diperlukan",
		})
		return
	}

	// 2. Convert ID to int
	idInt := 0
	if _, err := fmt.Sscanf(id, "%d", &idInt); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	// 3. Call service
	zones, err := h.sekolahService.GetSekolahZones(c.Request.Context(), idInt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan zona: " + err.Error(),
		})
		return
	}

	// 4. Return response
	if zones == nil {
		zones = []*models.Kelurahan{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   zones,
		"count":  len(zones),
	})
}

// GetSekolahWithQuota godoc
// @Summary      Get schools with quota info
// @Description  Get list of schools with available quota information
// @Tags         sekolah
// @Accept       json
// @Produce      json
// @Param        jenjang query     string  true  "Jenjang (SD/SMP)"
// @Success      200  {object}  object{status=bool,data=[]models.SekolahWithQuota,count=int} "success"
// @Failure      400     {object}  map[string]interface{} "bad request"
// @Router       /sekolah/quota [get]
func (h *SekolahHandler) GetSekolahWithQuota(c *gin.Context) {
	// 1. Get jenjang dari query parameter
	jenjang := c.Query("jenjang")
	if jenjang == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Parameter jenjang diperlukan (SD/SMP)",
		})
		return
	}

	// 2. Call service
	sekolahs, err := h.sekolahService.GetSekolahWithQuota(c.Request.Context(), jenjang)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan sekolah: " + err.Error(),
		})
		return
	}

	// 3. Return response
	if sekolahs == nil {
		sekolahs = []*models.SekolahWithQuota{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   sekolahs,
		"count":  len(sekolahs),
	})
}
// End of file trigger


