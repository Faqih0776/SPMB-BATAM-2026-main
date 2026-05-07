package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
)

type PengaduanService interface {
	SubmitComplaint(ctx context.Context, req *models.PengaduanRequest, userID *int) error
	GetAllComplaints(ctx context.Context, sekolahID int) ([]*models.Pengaduan, error)
	GetComplaintsByNIK(ctx context.Context, nik string) ([]*models.Pengaduan, error)
	GetComplaintsByIDPS(ctx context.Context, idps int) ([]*models.Pengaduan, error)
	GetComplaintByID(ctx context.Context, id int) (*models.Pengaduan, error)
	UpdateComplaintStatus(ctx context.Context, id int, status string) error
	BulkUpdateComplaintStatus(ctx context.Context, ids []int, status string) error
	AddTicketReply(ctx context.Context, ticketID int, senderType string, senderID int, message string) error
	DeleteTicketReply(ctx context.Context, replyID int) error
	DeleteComplaint(ctx context.Context, id int) error
}

type pengaduanServiceImpl struct {
	pengaduanRepo repository.PengaduanRepository
}

func NewPengaduanService(pengaduanRepo repository.PengaduanRepository) PengaduanService {
	return &pengaduanServiceImpl{
		pengaduanRepo: pengaduanRepo,
	}
}

func (s *pengaduanServiceImpl) SubmitComplaint(ctx context.Context, req *models.PengaduanRequest, userID *int) error {
	if len(req.NIK) != 16 { return errors.New("NIK harus 16 digit") }
	if len(strings.TrimSpace(req.Nama)) < 3 { return errors.New("nama minimal 3 karakter") }
	if len(strings.TrimSpace(req.IsiPengaduan)) < 10 { return errors.New("isi pengaduan minimal 10 karakter") }

	isiPengaduan := sanitizeInput(req.IsiPengaduan)
	
	ticketNo := fmt.Sprintf("TKT-%s-%d", time.Now().Format("20060102"), time.Now().UnixNano()%10000)

	pengaduan := &models.Pengaduan{
		TicketNo:       ticketNo,
		NIK:            req.NIK,
		IDPS:           userID,
		Target:         req.Target,
		Nama:           req.Nama,
		Email:          req.Email,
		NoHP:           req.NoHP,
		IsiPengaduan:   isiPengaduan,
		FileKTP:        req.FileKTP,
		Status:         "OPEN",
		PilihanSekolah: req.PilihanSekolah,
		SekolahID:      req.SekolahID,
		Subjek:         req.Subjek,
	}

	return s.pengaduanRepo.Create(ctx, pengaduan)
}

func (s *pengaduanServiceImpl) GetAllComplaints(ctx context.Context, sekolahID int) ([]*models.Pengaduan, error) {
	if sekolahID > 0 {
		return s.pengaduanRepo.FindBySekolahID(ctx, sekolahID)
	}
	return s.pengaduanRepo.FindAll(ctx)
}

func (s *pengaduanServiceImpl) GetComplaintsByNIK(ctx context.Context, nik string) ([]*models.Pengaduan, error) {
	return s.pengaduanRepo.FindByNIK(ctx, nik)
}

func (s *pengaduanServiceImpl) GetComplaintsByIDPS(ctx context.Context, idps int) ([]*models.Pengaduan, error) {
	return s.pengaduanRepo.FindByIDPS(ctx, idps)
}

func (s *pengaduanServiceImpl) GetComplaintByID(ctx context.Context, id int) (*models.Pengaduan, error) {
	return s.pengaduanRepo.FindByID(ctx, id)
}

func (s *pengaduanServiceImpl) UpdateComplaintStatus(ctx context.Context, id int, status string) error {
	return s.pengaduanRepo.UpdateStatus(ctx, id, status)
}

func (s *pengaduanServiceImpl) BulkUpdateComplaintStatus(ctx context.Context, ids []int, status string) error {
	return s.pengaduanRepo.UpdateBulkStatus(ctx, ids, status)
}

func (s *pengaduanServiceImpl) AddTicketReply(ctx context.Context, ticketID int, senderType string, senderID int, message string) error {
	if len(strings.TrimSpace(message)) == 0 {
		return errors.New("pesan tidak boleh kosong")
	}

	reply := &models.PengaduanResponse{
		PengaduanID: ticketID,
		SenderType:  senderType,
		SenderID:    senderID,
		Pesan:       sanitizeInput(message),
	}

	err := s.pengaduanRepo.AddResponse(ctx, reply)
	if err != nil { return err }

	// Update ticket status if admin replied
	if senderType == "ADMIN" {
		_ = s.pengaduanRepo.UpdateStatus(ctx, ticketID, "RESPONDED")
	}

	return nil
}

func (s *pengaduanServiceImpl) DeleteTicketReply(ctx context.Context, replyID int) error {
	return s.pengaduanRepo.DeleteResponse(ctx, replyID)
}

func sanitizeInput(input string) string {
	input = strings.ReplaceAll(input, "<script>", "")
	input = strings.ReplaceAll(input, "</script>", "")
	input = strings.ReplaceAll(input, "<", "&lt;")
	input = strings.ReplaceAll(input, ">", "&gt;")
	input = strings.ReplaceAll(input, "\"", "&quot;")
	input = strings.ReplaceAll(input, "'", "&#x27;")
	input = strings.ReplaceAll(input, "\n", "<br>")
	input = strings.ReplaceAll(input, "\r", "")
	return strings.TrimSpace(input)
}

func (s *pengaduanServiceImpl) DeleteComplaint(ctx context.Context, id int) error {
	return s.pengaduanRepo.Delete(ctx, id)
}
