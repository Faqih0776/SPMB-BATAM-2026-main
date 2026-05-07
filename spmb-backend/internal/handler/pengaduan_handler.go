package handler

import (
	"fmt"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/service"
	"github.com/spmb/backend/pkg/captcha"
)

type PengaduanHandler struct {
	pengaduanService service.PengaduanService
	captchaMgr       *captcha.CaptchaManager
}

func NewPengaduanHandler(pengaduanService service.PengaduanService, captchaMgr *captcha.CaptchaManager) *PengaduanHandler {
	return &PengaduanHandler{
		pengaduanService: pengaduanService,
		captchaMgr:       captchaMgr,
	}
}

func (h *PengaduanHandler) SubmitComplaint(c *gin.Context) {
	var req models.PengaduanRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Request tidak valid: " + err.Error()})
		return
	}

	userIDRaw, _ := c.Get("user_id")
	var userID *int
	if userIDRaw != nil {
		id := userIDRaw.(int)
		userID = &id
	}

	err := h.pengaduanService.SubmitComplaint(c.Request.Context(), &req, userID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Pengaduan berhasil dikirim"})
}

func (h *PengaduanHandler) GetAllComplaints(c *gin.Context) {
	var filterSekolahID int
	roleRaw, _ := c.Get("role")
	role, _ := roleRaw.(string)

	if role == "sekolah" || role == "kepala_sekolah" {
		if raw, exists := c.Get("sekolah_id"); exists && raw != nil {
			filterSekolahID, _ = raw.(int)
		}
	} else {
		if qID := c.Query("sekolah_id"); qID != "" {
			fmt.Sscanf(qID, "%d", &filterSekolahID)
		}
	}

	pengaduans, err := h.pengaduanService.GetAllComplaints(c.Request.Context(), filterSekolahID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": pengaduans, "count": len(pengaduans)})
}

func (h *PengaduanHandler) GetMyTickets(c *gin.Context) {
	userIDRaw, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"status": false, "message": "Unauthorized"})
		return
	}
	userID := userIDRaw.(int)

	pengaduans, err := h.pengaduanService.GetComplaintsByIDPS(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": pengaduans})
}

func (h *PengaduanHandler) GetTicketByID(c *gin.Context) {
	id, _ := strconv.Atoi(c.Param("id"))
	if id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID tidak valid"})
		return
	}

	ticket, err := h.pengaduanService.GetComplaintByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Tiket tidak ditemukan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "data": ticket})
}

func (h *PengaduanHandler) AddReply(c *gin.Context) {
	id, _ := strconv.Atoi(c.Param("id"))
	var req struct {
		Message string `json:"message" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	// Determine sender type and ID
	roleRaw, _ := c.Get("role")
	role, _ := roleRaw.(string)

	adminRoles := map[string]bool{"superadmin": true, "dinas": true, "sekolah": true, "kepala_sekolah": true}
	senderType := "PESERTA"
	var senderID int

	if adminRoles[role] {
		senderType = "ADMIN"
		if adminIDRaw, ok := c.Get("admin_id"); ok && adminIDRaw != nil {
			senderID, _ = adminIDRaw.(int)
		}
	} else {
		if userIDRaw, ok := c.Get("user_id"); ok && userIDRaw != nil {
			senderID, _ = userIDRaw.(int)
		}
	}

	err := h.pengaduanService.AddTicketReply(c.Request.Context(), id, senderType, senderID, req.Message)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Balasan berhasil dikirim"})
}

func (h *PengaduanHandler) UpdateStatus(c *gin.Context) {
	id, _ := strconv.Atoi(c.Param("id"))
	var req struct {
		Status string `json:"status" binding:"required,oneof=OPEN IN_PROGRESS RESPONDED RESOLVED CLOSED"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	err := h.pengaduanService.UpdateComplaintStatus(c.Request.Context(), id, req.Status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Status berhasil diupdate"})
}

func (h *PengaduanHandler) BulkUpdateComplaintStatus(c *gin.Context) {
	var req struct {
		IDs    []int  `json:"ids" binding:"required,min=1"`
		Status string `json:"status" binding:"required,oneof=OPEN IN_PROGRESS RESPONDED RESOLVED CLOSED"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	err := h.pengaduanService.BulkUpdateComplaintStatus(c.Request.Context(), req.IDs, req.Status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": fmt.Sprintf("%d tiket berhasil diupdate", len(req.IDs))})
}

func (h *PengaduanHandler) DeleteTicket(c *gin.Context) {
	id, _ := strconv.Atoi(c.Param("id"))
	if id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID tidak valid"})
		return
	}

	err := h.pengaduanService.DeleteComplaint(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Tiket berhasil dihapus"})
}

func (h *PengaduanHandler) DeleteReply(c *gin.Context) {
	replyID, _ := strconv.Atoi(c.Param("replyId"))
	if replyID <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID balasan tidak valid"})
		return
	}

	err := h.pengaduanService.DeleteTicketReply(c.Request.Context(), replyID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Balasan berhasil dihapus"})
}

func (h *PengaduanHandler) AdminCreateTicket(c *gin.Context) {
	var req struct {
		NIK          string `json:"nik" binding:"required"`
		Nama         string `json:"nama" binding:"required"`
		NoHP         string `json:"no_hp" binding:"required"`
		Email        string `json:"email"`
		Subjek       string `json:"subjek" binding:"required"`
		IsiPengaduan string `json:"pengaduan" binding:"required"`
		Target       string `json:"target" binding:"required,oneof=SEKOLAH_1 SEKOLAH_2 DINAS"`
		SekolahID    *int   `json:"sekolah_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	var emailPtr *string
	if req.Email != "" {
		emailPtr = &req.Email
	}

	pengaduanReq := &models.PengaduanRequest{
		NIK:          req.NIK,
		Nama:         req.Nama,
		NoHP:         req.NoHP,
		Email:        emailPtr,
		Subjek:       req.Subjek,
		IsiPengaduan: req.IsiPengaduan,
		Target:       req.Target,
		SekolahID:    req.SekolahID,
	}

	err := h.pengaduanService.SubmitComplaint(c.Request.Context(), pengaduanReq, nil)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Tiket berhasil dibuat"})
}

// ReopenTicket — peserta bisa membuka kembali tiket CLOSED (selama belum RESOLVED)
func (h *PengaduanHandler) ReopenTicket(c *gin.Context) {
	id, _ := strconv.Atoi(c.Param("id"))
	if id <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "ID tidak valid"})
		return
	}

	ticket, err := h.pengaduanService.GetComplaintByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"status": false, "message": "Tiket tidak ditemukan"})
		return
	}

	if ticket.Status == "RESOLVED" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Tiket yang sudah selesai tidak dapat dibuka kembali"})
		return
	}

	if ticket.Status != "CLOSED" {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Hanya tiket yang ditutup yang dapat dibuka kembali"})
		return
	}

	err = h.pengaduanService.UpdateComplaintStatus(c.Request.Context(), id, "OPEN")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Tiket berhasil dibuka kembali"})
}

// PublicSubmitComplaint — submit pengaduan tanpa login, Wajib CAPTCHA.
func (h *PengaduanHandler) PublicSubmitComplaint(c *gin.Context) {
	var req struct {
		NIK           string `json:"nik" binding:"required"`
		Nama          string `json:"nama" binding:"required"`
		NoHP          string `json:"no_hp" binding:"required"`
		Email         string `json:"email"`
		Subjek        string `json:"subjek" binding:"required"`
		IsiPengaduan  string `json:"pengaduan" binding:"required"`
		Target        string `json:"target" binding:"required,oneof=SEKOLAH_1 SEKOLAH_2 DINAS"`
		SekolahID     *int   `json:"sekolah_id"`
		CaptchaID     string `json:"captcha_id" binding:"required"`
		CaptchaAnswer string `json:"captcha_answer" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Data tidak lengkap: " + err.Error()})
		return
	}

	// Wajib verifikasi captcha (berdiri sendiri, tanpa lihat settings.EnableCaptcha)
	if h.captchaMgr == nil {
		c.JSON(http.StatusInternalServerError, gin.H{"status": false, "message": "Sistem CAPTCHA tidak tersedia"})
		return
	}

	if !h.captchaMgr.Verify(req.CaptchaID, req.CaptchaAnswer, true) {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": "Kode CAPTCHA tidak valid"})
		return
	}

	var emailPtr *string
	if req.Email != "" {
		emailPtr = &req.Email
	}

	pengaduanReq := &models.PengaduanRequest{
		NIK:          req.NIK,
		Nama:         req.Nama,
		NoHP:         req.NoHP,
		Email:        emailPtr,
		Subjek:       req.Subjek,
		IsiPengaduan: req.IsiPengaduan,
		Target:       req.Target,
		SekolahID:    req.SekolahID,
	}

	err := h.pengaduanService.SubmitComplaint(c.Request.Context(), pengaduanReq, nil)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"status": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": true, "message": "Pengaduan berhasil dikirim"})
}

