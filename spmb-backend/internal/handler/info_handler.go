package handler

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/pkg/captcha"
	"gorm.io/gorm"
)

// InfoHandler adalah handler untuk informasi publik
type InfoHandler struct {
	db            *gorm.DB
	jalurRepo     repository.JalurRepository
	kelurahanRepo repository.KelurahanRepository
	masterRepo    repository.MasterRepository
	pesertaRepo   repository.PesertaRepository
	sekolahRepo   repository.SekolahRepository
	captchaMgr    *captcha.CaptchaManager
}

// NewInfoHandler membuat InfoHandler baru
func NewInfoHandler(
	db *gorm.DB,
	jalurRepo repository.JalurRepository,
	kelurahanRepo repository.KelurahanRepository,
	masterRepo repository.MasterRepository,
	pesertaRepo repository.PesertaRepository,
	sekolahRepo repository.SekolahRepository,
	captchaMgr *captcha.CaptchaManager,
) *InfoHandler {
	return &InfoHandler{
		db:            db,
		jalurRepo:     jalurRepo,
		kelurahanRepo: kelurahanRepo,
		masterRepo:    masterRepo,
		pesertaRepo:   pesertaRepo,
		sekolahRepo:   sekolahRepo,
		captchaMgr:    captchaMgr,
	}
}

// GetAllJalur godoc
// @Summary      Get all admission routes
// @Description  Get all SPMB admission routes (jalur)
// @Tags         info
// @Accept       json
// @Produce      json
// @Param        jenjang query string false "Filter by jenjang (SD/SMP)"
// @Success      200  {object}  object{status=bool,data=[]models.JalurResult,count=int} "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/jalur [get]
func (h *InfoHandler) GetAllJalur(c *gin.Context) {
	// 1. Get jenjang dari query parameter (optional)
	jenjang := c.Query("jenjang")

	var results []models.JalurResult
	query := `
		SELECT mj.*, 
			   COALESCE((SELECT SUM(sk.terisi) FROM ms_sekolah_kuota sk WHERE sk.idjalur = mj.idjalur), 0) as terisi,
			   COALESCE((SELECT SUM(sk.kuota) FROM ms_sekolah_kuota sk WHERE sk.idjalur = mj.idjalur), 0) as kuota
		FROM ms_jalurspmb mj
	`

	// Remove strict filtering so all channels are visible for testing/search
	if jenjang != "" {
		query += " WHERE mj.jenjang = ? OR mj.jenjang = 'SEMUA'"
		query += " ORDER BY mj.urutan_tahap ASC, mj.idjalur ASC"
		err := h.db.WithContext(c.Request.Context()).Raw(query, jenjang).Scan(&results).Error
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mendapatkan jalur: " + err.Error()})
			return
		}
	} else {
		query += " ORDER BY mj.urutan_tahap ASC, mj.idjalur ASC"
		err := h.db.WithContext(c.Request.Context()).Raw(query).Scan(&results).Error
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Gagal mendapatkan jalur: " + err.Error()})
			return
		}
	}

	// 3. Return response
	if results == nil {
		results = []models.JalurResult{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   results,
		"count":  len(results),
	})
}

// GetKelurahan godoc
// @Summary      Get all kelurahan
// @Description  Get list of kelurahan (villages)
// @Tags         info
// @Accept       json
// @Produce      json
// @Param        idkecamatan query int false "Filter by kecamatan ID"
// @Success      200  {object}  object{status=bool,data=[]models.Kelurahan,count=int} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/kelurahan [get]
func (h *InfoHandler) GetKelurahan(c *gin.Context) {
	// 1. Get idkecamatan dari query parameter (optional)
	idKecamatanStr := c.Query("idkecamatan")
	var idKecamatan *int

	if idKecamatanStr != "" {
		id, err := strconv.Atoi(idKecamatanStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{
				"status":  false,
				"message": "ID kecamatan tidak valid",
			})
			return
		}
		idKecamatan = &id
	}

	// 2. Call repository
	var kelurahans interface{}
	var err error

	if idKecamatan != nil {
		kelurahans, err = h.kelurahanRepo.FindByKecamatan(c.Request.Context(), *idKecamatan)
	} else {
		kelurahans, err = h.kelurahanRepo.FindAll(c.Request.Context())
	}

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan kelurahan: " + err.Error(),
		})
		return
	}

	// 3. Return response
	var count int
	if kelurahans == nil {
		kelurahans = []*models.Kelurahan{}
	}
	if list, ok := kelurahans.([]*models.Kelurahan); ok {
		count = len(list)
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   kelurahans,
		"count":  count,
	})
}

// GetAgama godoc
// @Summary      Get all religions
// @Description  Get list of religions (agama)
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  object{status=bool,data=[]models.Agama,count=int} "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/agama [get]
func (h *InfoHandler) GetAgama(c *gin.Context) {
	agamas, err := h.masterRepo.GetAllAgama(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan data agama: " + err.Error(),
		})
		return
	}

	if agamas == nil {
		agamas = []*models.Agama{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   agamas,
		"count":  len(agamas),
	})
}

// GetPekerjaan godoc
// @Summary      Get all occupations
// @Description  Get list of occupations (pekerjaan)
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  object{status=bool,data=[]models.Pekerjaan,count=int} "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/pekerjaan [get]
func (h *InfoHandler) GetPekerjaan(c *gin.Context) {
	pekerjaans, err := h.masterRepo.GetAllPekerjaan(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan data pekerjaan: " + err.Error(),
		})
		return
	}

	if pekerjaans == nil {
		pekerjaans = []*models.Pekerjaan{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   pekerjaans,
		"count":  len(pekerjaans),
	})
}

// GetPendidikan godoc
// @Summary      Get all education levels
// @Description  Get list of education levels (pendidikan)
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  object{status=bool,data=[]models.Pendidikan,count=int} "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/pendidikan [get]
func (h *InfoHandler) GetPendidikan(c *gin.Context) {
	pendidikans, err := h.masterRepo.GetAllPendidikan(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan data pendidikan: " + err.Error(),
		})
		return
	}

	if pendidikans == nil {
		pendidikans = []*models.Pendidikan{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   pendidikans,
		"count":  len(pendidikans),
	})
}

// GetKhusus godoc
// @Summary      Get all special categories
// @Description  Get list of special categories (khusus)
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  object{status=bool,data=[]models.Khusus,count=int} "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/khusus [get]
func (h *InfoHandler) GetKhusus(c *gin.Context) {
	khusus, err := h.masterRepo.GetAllKhusus(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan data khusus: " + err.Error(),
		})
		return
	}

	if khusus == nil {
		khusus = []*models.Khusus{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   khusus,
		"count":  len(khusus),
	})
}

// GetTransport godoc
// @Summary      Get all transportation types
// @Description  Get list of transportation types
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  object{status=bool,data=[]models.Transport,count=int} "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/transport [get]
func (h *InfoHandler) GetTransport(c *gin.Context) {
	transports, err := h.masterRepo.GetAllTransport(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan data transport: " + err.Error(),
		})
		return
	}

	if transports == nil {
		transports = []*models.Transport{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   transports,
		"count":  len(transports),
	})
}

// GetActiveJalur godoc
// @Summary      Get active admission routes
// @Description  Get currently active/open admission routes
// @Tags         info
// @Accept       json
// @Produce      json
// @Param        jenjang query string true "Jenjang (SD/SMP)"
// @Success      200  {object}  object{status=bool,data=[]models.JalurSPMB,count=int} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/jalur/active [get]
func (h *InfoHandler) GetActiveJalur(c *gin.Context) {
	// 1. Get jenjang dari query
	jenjang := c.Query("jenjang")
	if jenjang == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Parameter jenjang diperlukan (SD/SMP)",
		})
		return
	}

	// 2. Get tanggal hari ini
	now := time.Now()

	// 3. Call service untuk get active jalur
	jalurs, err := h.jalurRepo.GetActiveJalur(c.Request.Context(), jenjang, now)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan jalur aktif: " + err.Error(),
		})
		return
	}

	// 4. Return response
	if jalurs == nil {
		jalurs = []*models.JalurSPMB{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   jalurs,
		"count":  len(jalurs),
	})
}

// GetQuotaInfo godoc
// @Summary      Get school quota info
// @Description  Get quota information for a specific school and route
// @Tags         info
// @Accept       json
// @Produce      json
// @Param        idSekolah path int true "School ID"
// @Param        jalur path string true "Route (zonasi/domisili/afirmasi/prestasi/mutasi/perpindahan)"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /info/quota/{idSekolah}/{jalur} [get]
func (h *InfoHandler) GetQuotaInfo(c *gin.Context) {
	// 1. Get parameters
	idSekolahStr := c.Param("idSekolah")
	jalur := c.Param("jalur")

	// 2. Parse ID
	idSekolah, err := strconv.Atoi(idSekolahStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "ID sekolah tidak valid",
		})
		return
	}

	// 3. Validate jalur
	validJalur := map[string]bool{
		"zonasi":      true,
		"domisili":    true,
		"afirmasi":    true,
		"prestasi":    true,
		"mutasi":      true,
		"perpindahan": true,
	}

	if !validJalur[jalur] {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Jalur tidak valid. Pilihan: zonasi, domisili, afirmasi, prestasi, mutasi",
		})
		return
	}

	// 4. Call service untuk get quota (butuh sekolahRepo di sini)
	// Untuk sekarang return mock data
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"id_sekolah": idSekolah,
			"jalur":      jalur,
			"quota":      0,
			"terisi":     0,
			"sisa":       0,
		},
	})
}

// GetStatistics godoc
// @Summary      Get global statistics
// @Description  Get overall statistics for the homepage (schools, quotas, registered)
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  object{status=bool,data=models.GlobalStatisticsResponse} "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/statistics [get]
func (h *InfoHandler) GetStatistics(c *gin.Context) {
	schools, smpQuotas, sdQuotas, registered, sdRegistered, smpRegistered, jalurStats, err := h.masterRepo.GetGlobalStatistics(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan statistik: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"schools":        schools,
			"smp_quotas":     smpQuotas,
			"sd_quotas":      sdQuotas,
			"registered":     registered,
			"sd_registered":  sdRegistered,
			"smp_registered": smpRegistered,
			"jalur_stats":    jalurStats,
		},
	})
}

// GetPopularSchools godoc
// @Summary      Get popular schools
// @Description  Get schools with most registrants
// @Tags         info
// @Accept       json
// @Produce      json
// @Param        jenjang query string true "Jenjang (SD/SMP)"
// @Success      200  {object}  object{status=bool,data=[]map[string]interface{}} "success"
// @Router       /info/schools/popular [get]
func (h *InfoHandler) GetPopularSchools(c *gin.Context) {
	jenjang := c.Query("jenjang")
	if jenjang == "" {
		jenjang = "SMP"
	}

	schools, err := h.sekolahRepo.GetTopSchools(c.Request.Context(), jenjang, 5)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan sekolah populer: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   schools,
	})
}

// GetSystemSettings godoc
// @Summary      Get system settings
// @Description  Get public system settings (registration mode, current year, radius limits)
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  models.SystemSetting "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/settings [get]
func (h *InfoHandler) GetSystemSettings(c *gin.Context) {
	settings, err := h.masterRepo.GetSystemSettings(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan pengaturan server: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   settings,
	})
}

// GetBrowserInfo godoc
// @Summary      Get browser information
// @Description  Get client browser and OS information
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/browser [get]
func (h *InfoHandler) GetBrowserInfo(c *gin.Context) {
	// Get user agent
	userAgent := c.GetHeader("User-Agent")

	// Parse user agent untuk dapatkan info browser
	browserInfo := parseUserAgent(userAgent)

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   browserInfo,
	})
}

// Helper function untuk parse user agent
func parseUserAgent(userAgent string) map[string]interface{} {
	info := make(map[string]interface{})

	// Simple detection (bisa diperluas dengan library proper)
	if contains(userAgent, "Firefox") {
		info["browser"] = "Firefox"
	} else if contains(userAgent, "Chrome") {
		info["browser"] = "Chrome"
	} else if contains(userAgent, "Safari") {
		info["browser"] = "Safari"
	} else if contains(userAgent, "Edge") {
		info["browser"] = "Edge"
	} else {
		info["browser"] = "Unknown"
	}

	// Detect OS
	if contains(userAgent, "Windows") {
		info["os"] = "Windows"
	} else if contains(userAgent, "Mac") {
		info["os"] = "macOS"
	} else if contains(userAgent, "Linux") {
		info["os"] = "Linux"
	} else if contains(userAgent, "Android") {
		info["os"] = "Android"
	} else if contains(userAgent, "iOS") {
		info["os"] = "iOS"
	} else {
		info["os"] = "Unknown"
	}

	info["user_agent"] = userAgent

	return info
}

func contains(s, substr string) bool {
	return len(s) > 0 && (s == substr || len(s) > 0 && (s[0:len(substr)] == substr || indexOf(s, substr) >= 0))
}

func indexOf(s, substr string) int {
	for i := 0; i <= len(s)-len(substr); i++ {
		if s[i:i+len(substr)] == substr {
			return i
		}
	}
	return -1
}

// GetPublicPendaftar godoc
// @Summary      Get public pendaftar data
// @Description  Get paginated list of registered participants
// @Tags         info
// @Accept       json
// @Produce      json
// @Param        jenjang query string false "Filter by jenjang (SD/SMP)"
// @Param        page    query int    false "Page number"
// @Param        limit   query int    false "Items per page"
// @Param        search  query string false "Search query"
// @Success      200  {object}  object{status=bool,data=[]models.PublicPesertaDTO,meta=object{page=int,limit=int,total=int64}} "success"
// @Router       /info/pendaftar [get]
func (h *InfoHandler) GetPublicPendaftar(c *gin.Context) {
	jenjang := c.Query("jenjang")

	pageStr := c.DefaultQuery("page", "1")
	limitStr := c.DefaultQuery("limit", "10")
	search := c.Query("search")

	page, _ := strconv.Atoi(pageStr)
	limit, _ := strconv.Atoi(limitStr)

	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 10
	}

	pesertas, total, err := h.pesertaRepo.FindPublicData(c.Request.Context(), jenjang, page, limit, search)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan data pendaftar: " + err.Error(),
		})
		return
	}

	settings, settingsErr := h.masterRepo.GetSystemSettings(c.Request.Context())
	globalAnnouncementOpen := false
	if settingsErr == nil && settings != nil {
		globalAnnouncementOpen = settings.AnnouncementOpen
	}

	// Load per-jalur/jenjang announcement configs
	var announcementConfigs []models.AnnouncementConfig
	_ = h.db.AutoMigrate(&models.AnnouncementConfig{})
	_ = h.db.Find(&announcementConfigs)

	isAnnouncementOpen := func(jalurID *int32, jenjang string) bool {
		if globalAnnouncementOpen {
			return true
		}
		for _, cfg := range announcementConfigs {
			if !cfg.IsOpen {
				continue
			}
			jalurMatch := cfg.JalurID == nil || jalurID == nil || int32(*cfg.JalurID) == *jalurID
			jenjangMatch := cfg.Jenjang == "" || cfg.Jenjang == jenjang
			if jalurMatch && jenjangMatch {
				return true
			}
		}
		return false
	}

	data := []models.PublicPesertaDTO{}
	for _, p := range pesertas {
		var asalSekolah string
		if p.AsalSekolah != nil {
			asalSekolah = *p.AsalSekolah
		}

		dto := models.PublicPesertaDTO{
			NomorPendaftaran: p.NoPendaftaran,
			NamaLengkap:      p.NamaLengkap,
			AsalSekolah:      asalSekolah,
			StatusBerkas:     p.StatusBerkas,
			CreatedAt:        p.CreatedAt,
			IDSekolah1:       p.IDSekolah1,
			IDSekolah2:       p.IDSekolah2,
			IDSekolah3:       p.IDSekolah3,
			Jenjang:          p.Jenjang,
			Kecamatan:        p.Kecamatan,
			Foto:             p.GetFotoURL(),
		}

		if !isAnnouncementOpen(p.IDJalur, p.Jenjang) && (p.StatusBerkas == "DITERIMA" || p.StatusBerkas == "DITOLAK") {
			dto.StatusBerkas = "PENDING"
		}

		// Populate school names
		if p.IDSekolah1 != nil && *p.IDSekolah1 > 0 {
			name, err := h.pesertaRepo.GetSekolahName(c.Request.Context(), *p.IDSekolah1)
			if err == nil {
				dto.NamaSekolah1 = name
			}
		}
		if p.IDSekolah2 != nil && *p.IDSekolah2 > 0 {
			name, err := h.pesertaRepo.GetSekolahName(c.Request.Context(), *p.IDSekolah2)
			if err == nil {
				dto.NamaSekolah2 = name
			}
		}
		// Pilihan 3 disembunyikan sesuai permintaan (Hanya Dinas/Superadmin)

		// Populate Jalur Name (new)
		if p.IDJalur != nil && *p.IDJalur > 0 {
			jName, err := h.pesertaRepo.GetJalurName(c.Request.Context(), int(*p.IDJalur))
			if err == nil {
				dto.NamaJalur = jName
			}
		}

		// Populate accepted school info if DITERIMA
		if isAnnouncementOpen(p.IDJalur, p.Jenjang) && p.StatusBerkas == "DITERIMA" {
			accepted, err := h.pesertaRepo.GetStatusDiterima(c.Request.Context(), int(p.IDPS))
			if err == nil && accepted != nil {
				dto.SekolahDiterima = accepted.NamaSekolah
				dto.JalurDiterima = accepted.Jalur
			}
		}

		data = append(data, dto)
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   data,
		"meta": gin.H{
			"page":  page,
			"limit": limit,
			"total": total,
		},
	})
}

// GetTimelines godoc
// @Summary      Get registration timeline
// @Description  Get public registration timeline
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/timeline [get]
func (h *InfoHandler) GetTimelines(c *gin.Context) {
	timelines, err := h.masterRepo.GetTimelines(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan timeline: " + err.Error(),
		})
		return
	}

	if timelines == nil {
		timelines = []models.Timeline{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   timelines,
	})
}

// GetRequirements godoc
// @Summary      Get registration requirements
// @Description  Get public registration requirements
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/requirements [get]
func (h *InfoHandler) GetRequirements(c *gin.Context) {
	requirements, err := h.masterRepo.GetRequirements(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan persyaratan: " + err.Error(),
		})
		return
	}

	if requirements == nil {
		requirements = []models.Requirement{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   requirements,
	})
}

// GetRegistrationFlows godoc
// @Summary      Get registration flow
// @Description  Get public registration flow
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/flow [get]
func (h *InfoHandler) GetRegistrationFlows(c *gin.Context) {
	flows, err := h.masterRepo.GetRegistrationFlows(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan alur: " + err.Error(),
		})
		return
	}

	if flows == nil {
		flows = []models.RegistrationFlow{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   flows,
	})
}

// GetFaqs godoc
// @Summary      Get faqs
// @Description  Get public faqs
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/faq [get]
func (h *InfoHandler) GetFaqs(c *gin.Context) {
	faqs, err := h.masterRepo.GetFAQs(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan faq: " + err.Error(),
		})
		return
	}

	if faqs == nil {
		faqs = []models.FAQ{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   faqs,
	})
}

// GetJuknis godoc
// @Summary      Get juknis
// @Description  Get public juknis
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/juknis [get]
func (h *InfoHandler) GetJuknis(c *gin.Context) {
	juknis, err := h.masterRepo.GetJuknis(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan juknis: " + err.Error(),
		})
		return
	}

	if juknis == nil {
		juknis = []models.Juknis{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   juknis,
	})
}

// GetPrestasiParameter godoc
// @Summary      Get prestasi parameters (public)
// @Description  Returns scoring parameters used by the Prestasi engine (Juknis 2026/2027)
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/prestasi/parameter [get]
func (h *InfoHandler) GetPrestasiParameter(c *gin.Context) {
	type AcademicBand struct {
		MinAvg float64 `json:"min_avg"`
		Score  int     `json:"score"`
	}

	type PrestasiRow struct {
		Tingkat    string `json:"tingkat"`
		Juara      string `json:"juara"`
		Perorangan int    `json:"perorangan"`
		Beregu     int    `json:"beregu"`
		Masal      int    `json:"masal"`
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data": gin.H{
			"academic_bands": []AcademicBand{
				{MinAvg: 97.00, Score: 70},
				{MinAvg: 94.00, Score: 60},
				{MinAvg: 91.00, Score: 50},
				{MinAvg: 88.00, Score: 40},
				{MinAvg: 85.00, Score: 30},
				{MinAvg: 0.00, Score: 0},
			},
			"competition": []PrestasiRow{
				{Tingkat: "Internasional", Juara: "Juara 1", Perorangan: 100, Beregu: 95, Masal: 90},
				{Tingkat: "Internasional", Juara: "Juara 2", Perorangan: 95, Beregu: 90, Masal: 85},
				{Tingkat: "Internasional", Juara: "Juara 3", Perorangan: 90, Beregu: 85, Masal: 80},
				{Tingkat: "Nasional", Juara: "Juara 1", Perorangan: 85, Beregu: 80, Masal: 75},
				{Tingkat: "Nasional", Juara: "Juara 2", Perorangan: 80, Beregu: 75, Masal: 70},
				{Tingkat: "Nasional", Juara: "Juara 3", Perorangan: 75, Beregu: 70, Masal: 65},
				{Tingkat: "Regional/Wilayah", Juara: "Juara 1", Perorangan: 70, Beregu: 65, Masal: 60},
				{Tingkat: "Regional/Wilayah", Juara: "Juara 2", Perorangan: 65, Beregu: 60, Masal: 55},
				{Tingkat: "Regional/Wilayah", Juara: "Juara 3", Perorangan: 60, Beregu: 55, Masal: 50},
				{Tingkat: "Provinsi", Juara: "Juara 1", Perorangan: 55, Beregu: 50, Masal: 45},
				{Tingkat: "Provinsi", Juara: "Juara 2", Perorangan: 50, Beregu: 45, Masal: 40},
				{Tingkat: "Provinsi", Juara: "Juara 3", Perorangan: 45, Beregu: 40, Masal: 35},
				{Tingkat: "Kota", Juara: "Juara 1", Perorangan: 40, Beregu: 35, Masal: 30},
				{Tingkat: "Kota", Juara: "Juara 2", Perorangan: 35, Beregu: 30, Masal: 25},
				{Tingkat: "Kota", Juara: "Juara 3", Perorangan: 30, Beregu: 25, Masal: 20},
			},
			"non_competition": []PrestasiRow{
				{Tingkat: "Internasional", Juara: "Juara 1", Perorangan: 85, Beregu: 80, Masal: 75},
				{Tingkat: "Internasional", Juara: "Juara 2", Perorangan: 80, Beregu: 75, Masal: 70},
				{Tingkat: "Internasional", Juara: "Juara 3", Perorangan: 75, Beregu: 70, Masal: 65},
				{Tingkat: "Nasional", Juara: "Juara 1", Perorangan: 70, Beregu: 65, Masal: 60},
				{Tingkat: "Nasional", Juara: "Juara 2", Perorangan: 65, Beregu: 60, Masal: 55},
				{Tingkat: "Nasional", Juara: "Juara 3", Perorangan: 60, Beregu: 55, Masal: 50},
				{Tingkat: "Provinsi", Juara: "Juara 1", Perorangan: 55, Beregu: 50, Masal: 45},
				{Tingkat: "Provinsi", Juara: "Juara 2", Perorangan: 50, Beregu: 45, Masal: 40},
				{Tingkat: "Provinsi", Juara: "Juara 3", Perorangan: 45, Beregu: 40, Masal: 35},
				{Tingkat: "Kota", Juara: "Juara 1", Perorangan: 40, Beregu: 35, Masal: 30},
				{Tingkat: "Kota", Juara: "Juara 2", Perorangan: 35, Beregu: 30, Masal: 25},
				{Tingkat: "Kota", Juara: "Juara 3", Perorangan: 30, Beregu: 25, Masal: 20},
			},
			"tka": []AcademicBand{
				{MinAvg: 0, Score: 60},
				{MinAvg: 0, Score: 70},
			},
			"notes": []string{
				"Nilai rapor minimal 85.00 dari akumulasi semester 1 sampai semester 5 kelas 4 dan 5.",
				"Sertifikat yang dihitung diterbitkan paling lama 3 tahun sebelum tanggal pendaftaran SPMB.",
				"Nilai TKA kategori Baik mendapat skor 60 dan Istimewa mendapat skor 70.",
			},
		},
	})
}

// GetInformations godoc
// @Summary      Get all latest information
// @Description  Get public latest information (news/announcements)
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/information [get]
func (h *InfoHandler) GetInformations(c *gin.Context) {
	informations, err := h.masterRepo.GetInformations(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan informasi: " + err.Error(),
		})
		return
	}

	if informations == nil {
		informations = []models.Information{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   informations,
	})
}

// GetVideoTutorials godoc
// @Summary      Get all video tutorials
// @Description  Get public video tutorials
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]interface{} "success"
// @Router       /info/video-tutorial [get]
func (h *InfoHandler) GetVideoTutorials(c *gin.Context) {
	videos, err := h.masterRepo.GetVideoTutorials(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mendapatkan video tutorial: " + err.Error(),
		})
		return
	}

	if videos == nil {
		videos = []models.VideoTutorial{}
	}
	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   videos,
	})
}

// GetCaptcha godoc
// @Summary      Get captcha
// @Description  Get a new captcha for form validation
// @Tags         info
// @Accept       json
// @Produce      json
// @Success      200  {object}  captcha.CaptchaResponse "success"
// @Failure      500  {object}  map[string]interface{} "server error"
// @Router       /info/captcha [get]
func (h *InfoHandler) GetCaptcha(c *gin.Context) {
	if h.captchaMgr == nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Captcha manager not initialized",
		})
		return
	}

	response, err := h.captchaMgr.Generate()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Gagal mengenerate captcha: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status": true,
		"data":   response,
	})
}

// VerifyCaptcha godoc
// @Summary      Verify captcha
// @Description  Verify captcha answer
// @Tags         info
// @Accept       json
// @Produce      json
// @Param        request body map[string]string true "Captcha verification request"
// @Success      200  {object}  map[string]interface{} "success"
// @Failure      400  {object}  map[string]interface{} "bad request"
// @Router       /info/captcha/verify [post]
func (h *InfoHandler) VerifyCaptcha(c *gin.Context) {
	var req struct {
		ID     string `json:"id" binding:"required"`
		Answer string `json:"answer" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Data tidak valid",
		})
		return
	}

	if h.captchaMgr == nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"status":  false,
			"message": "Captcha manager not initialized",
		})
		return
	}

	isValid := h.captchaMgr.Verify(req.ID, req.Answer, false)
	if !isValid {
		c.JSON(http.StatusBadRequest, gin.H{
			"status":  false,
			"message": "Kode CAPTCHA tidak valid",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  true,
		"message": "Captcha valid",
	})
}
