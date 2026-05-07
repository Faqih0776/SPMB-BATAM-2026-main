package service

import (
	"context"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
)

type BerkasService interface {
	// Master Berkas (Admin)
	GetAllMasterBerkas(ctx context.Context, activeOnly bool, jalurID *int) ([]*models.MasterBerkas, error)
	CreateMasterBerkas(ctx context.Context, req *models.MasterBerkasRequest) error
	UpdateMasterBerkas(ctx context.Context, id int, req *models.MasterBerkasRequest) error
	DeleteMasterBerkas(ctx context.Context, id int) error

	// Peserta Berkas
	GetPesertaBerkas(ctx context.Context, idps int) ([]*models.PesertaBerkas, error)
	UploadBerkas(ctx context.Context, idps int, idBerkas int, filePath string, fileSize int) error
	// Admin-only operations on individual berkas
	UpdateBerkasStatus(ctx context.Context, berkasID int, status, catatan string) error
	DeletePesertaBerkasAdmin(ctx context.Context, berkasID int) error
	GetPesertaBerkasByID(ctx context.Context, id int) (*models.PesertaBerkas, error)
}

type berkasServiceImpl struct {
	berkasRepo repository.BerkasRepository
	aiService  AiService
}

func NewBerkasService(berkasRepo repository.BerkasRepository, aiService AiService) BerkasService {
	return &berkasServiceImpl{
		berkasRepo: berkasRepo,
		aiService:  aiService,
	}
}

func (s *berkasServiceImpl) GetAllMasterBerkas(ctx context.Context, activeOnly bool, jalurID *int) ([]*models.MasterBerkas, error) {
	return s.berkasRepo.GetAllMasterBerkas(ctx, activeOnly, jalurID)
}

func (s *berkasServiceImpl) CreateMasterBerkas(ctx context.Context, req *models.MasterBerkasRequest) error {
	berkas := &models.MasterBerkas{
		NamaBerkas:  req.NamaBerkas,
		KodeBerkas:  req.KodeBerkas,
		IsRequired:  req.IsRequired,
		TipeAllowed: req.TipeAllowed,
		MaxSizeKB:   req.MaxSizeKB,
		Keterangan:  req.Keterangan,
	}
	if req.IsActive != nil {
		berkas.IsActive = *req.IsActive
	} else {
		berkas.IsActive = true
	}
	// Teruskan jalurIDs ke repository
	return s.berkasRepo.CreateMasterBerkas(ctx, berkas, req.JalurIDs)
}

func (s *berkasServiceImpl) UpdateMasterBerkas(ctx context.Context, id int, req *models.MasterBerkasRequest) error {
	berkas, err := s.berkasRepo.GetMasterBerkasByID(ctx, id)
	if err != nil {
		return err
	}

	berkas.NamaBerkas = req.NamaBerkas
	berkas.KodeBerkas = req.KodeBerkas
	berkas.IsRequired = req.IsRequired
	berkas.TipeAllowed = req.TipeAllowed
	berkas.MaxSizeKB = req.MaxSizeKB
	berkas.Keterangan = req.Keterangan
	if req.IsActive != nil {
		berkas.IsActive = *req.IsActive
	}

	// Teruskan jalurIDs (bisa kosong = semua jalur)
	return s.berkasRepo.UpdateMasterBerkas(ctx, berkas, req.JalurIDs)
}

func (s *berkasServiceImpl) DeleteMasterBerkas(ctx context.Context, id int) error {
	return s.berkasRepo.DeleteMasterBerkas(ctx, id)
}

func (s *berkasServiceImpl) GetPesertaBerkas(ctx context.Context, idps int) ([]*models.PesertaBerkas, error) {
	return s.berkasRepo.GetBerkasByPesertaID(ctx, idps)
}

func (s *berkasServiceImpl) UploadBerkas(ctx context.Context, idps int, idBerkas int, filePath string, fileSize int) error {
	berkas := &models.PesertaBerkas{
		IDPS:     idps,
		IDBerkas: idBerkas,
		FilePath: filePath,
		FileSize: fileSize,
		Status:   "PENDING",
	}
	err := s.berkasRepo.UploadPesertaBerkas(ctx, berkas)
	if err != nil {
		return err
	}

	// Trigger AI OCR in background if enabled
	if s.aiService != nil {
		go func() {
			bgCtx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
			defer cancel()
			s.aiService.AnalyzeDocument(bgCtx, &models.AiAnalyzeRequest{
				IDPS:            idps,
				IDPesertaBerkas: berkas.ID,
				FilePath:        filePath,
				NamaBerkas:      berkas.MasterBerkas.NamaBerkas,
			})
		}()
	}

	return nil
}

func (s *berkasServiceImpl) UpdateBerkasStatus(ctx context.Context, berkasID int, status, catatan string) error {
	return s.berkasRepo.UpdatePesertaBerkasStatus(ctx, berkasID, status, catatan)
}

func (s *berkasServiceImpl) DeletePesertaBerkasAdmin(ctx context.Context, berkasID int) error {
	return s.berkasRepo.DeletePesertaBerkas(ctx, berkasID)
}

func (s *berkasServiceImpl) GetPesertaBerkasByID(ctx context.Context, id int) (*models.PesertaBerkas, error) {
	return s.berkasRepo.GetPesertaBerkasByID(ctx, id)
}
