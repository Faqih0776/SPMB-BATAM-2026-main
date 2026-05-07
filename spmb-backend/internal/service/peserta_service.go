package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/internal/ws"
)

type PesertaService interface {
	GetProfile(ctx context.Context, userID int) (*models.Peserta, error)
	UpdateDataDiri(ctx context.Context, userID int, req *models.DataDiriRequest) error
	UpdatePrestasi(ctx context.Context, userID int, req *models.PrestasiRequest) error
	UpdatePerwalian(ctx context.Context, userID int, req *models.PerwalianRequest) error
	UploadBerkas(ctx context.Context, userID int, berkas *models.BerkasRequest) error
	SelectSchool(ctx context.Context, userID int, req *models.SchoolSelectionRequest) error
	KonfirmasiPendaftaran(ctx context.Context, userID int) error
	SelectJalur(ctx context.Context, userID int, idJalur int) error
	GetStatus(ctx context.Context, userID int) (*models.StatusResponse, error)
	GetMyRanking(ctx context.Context, userID int) ([]models.MyRankingResponse, error)
	GetStatusDiterima(ctx context.Context, userID int) (*models.SekolahDiterima, error)
	ValidateAge(tanggalLahir time.Time, jenjang string) error
	ValidateNIK(nik, jenjang string, tanggalLahir *time.Time) error
	SyncCompleteBerkasStatus(ctx context.Context, userID int) (int, error)
	SyncAndNotify(ctx context.Context, userID int, stepName string)
	NotifyBerkasStatusChange(ctx context.Context, userID int, docName, status, note string) error
	UpdatePhoto(ctx context.Context, userID int, photoURL string) error
	RecalculatePrestasiScore(ctx context.Context, userID int) error
	UpdatePrestasiSelection(ctx context.Context, userID int, academicSelected, nonAcademicSelected bool) error
	GetParentData(ctx context.Context, nik string) (map[string]interface{}, error)
	SavePrestasiDoc(ctx context.Context, userID int, doc *models.PrestasiDoc) error
	SavePrestasiDocWithSelection(ctx context.Context, userID int, doc *models.PrestasiDoc, academicSelected, nonAcademicSelected bool) error
	DeletePrestasiDoc(ctx context.Context, userID int, docID string) error
	GetPrestasiDocStatus(ctx context.Context, userID int) (*models.PrestasiDocStatus, error)
	GetPrestasiDocStatuses(ctx context.Context, userID int) ([]models.PrestasiDocStatus, error)
	GetAllPrestasiDocs(ctx context.Context, userID int) ([]models.PrestasiDoc, error)
	GetPrestasiNilai(ctx context.Context, userID int) ([]models.PrestasiNilai, error)
	UpdatePrestasiDocSelection(ctx context.Context, userID int, docID int, req *models.PrestasiDocSelectionRequest) error
	SetCompletePrestasiStatus(ctx context.Context, userID int, status int) error
	UpdateGranularStatus(ctx context.Context, userID int, category, status, reason string) error
}

type pesertaServiceImpl struct {
	pesertaRepo         repository.PesertaRepository
	prestasiDocRepo     repository.PrestasiDocRepository
	userRepo            repository.UserRepository
	berkasRepo          repository.BerkasRepository
	masterRepo          repository.MasterRepository
	notificationService NotificationService
	adminSekolahService *AdminSekolahService
	periodService       PeriodService
	achievementService  AchievementService
}

func NewPesertaService(
	pesertaRepo repository.PesertaRepository,
	prestasiDocRepo repository.PrestasiDocRepository,
	userRepo repository.UserRepository,
	berkasRepo repository.BerkasRepository,
	masterRepo repository.MasterRepository,
	notificationService NotificationService,
	adminSekolahService *AdminSekolahService,
	periodService PeriodService,
	achievementService AchievementService,
) PesertaService {
	return &pesertaServiceImpl{
		pesertaRepo:         pesertaRepo,
		prestasiDocRepo:     prestasiDocRepo,
		userRepo:            userRepo,
		berkasRepo:          berkasRepo,
		masterRepo:          masterRepo,
		notificationService: notificationService,
		adminSekolahService: adminSekolahService,
		periodService:       periodService,
		achievementService:  achievementService,
	}
}

func normalizePrestasiRapor(avg float64, band string) (float64, string) {
	band = strings.TrimSpace(band)
	if avg > 0 {
		return avg, band
	}
	if band == "" {
		return 0, ""
	}
	normalized := strings.ReplaceAll(strings.ToUpper(band), " ", "")
	if strings.Contains(normalized, "-") {
		parts := strings.Split(normalized, "-")
		if len(parts) > 0 {
			if v, err := strconv.ParseFloat(parts[0], 64); err == nil {
				return v, normalized
			}
		}
	}
	if v, err := strconv.ParseFloat(normalized, 64); err == nil {
		return v, normalized
	}
	return 0, normalized
}

func derivePrestasiGroupKey(item models.PrestasiItem) string {
	if strings.TrimSpace(item.GroupKey) != "" {
		return strings.ToLower(strings.TrimSpace(item.GroupKey))
	}
	keyParts := []string{
		strings.ToLower(strings.TrimSpace(item.JenisPrestasi)),
		strings.ToLower(strings.TrimSpace(item.TingkatPrestasi)),
		strings.ToLower(strings.TrimSpace(item.JenisJuara)),
		strings.ToLower(strings.TrimSpace(item.KategoriPrestasi)),
	}
	key := strings.Join(keyParts, "|")
	return strings.Trim(key, "|")
}

func isFixedNonAcademicPrestasi(name, jenis string) bool {
	normalizedName := strings.ToLower(strings.TrimSpace(name))
	normalizedJenis := strings.ToLower(strings.TrimSpace(jenis))
	if !strings.Contains(normalizedJenis, "non") {
		return false
	}

	return strings.Contains(normalizedName, "osis") ||
		strings.Contains(normalizedName, "osim") ||
		strings.Contains(normalizedName, "mpk") ||
		strings.Contains(normalizedName, "bes") ||
		strings.Contains(normalizedName, "pramuka")
}

func isPrestasiTkaItem(item models.PrestasiItem) bool {
	section := strings.ToLower(strings.TrimSpace(item.Section))
	jenis := strings.ToLower(strings.TrimSpace(item.JenisPrestasi))
	nama := strings.ToLower(strings.TrimSpace(item.Nama))
	return section == "tka" || strings.Contains(jenis, "tka") || strings.Contains(nama, "tka")
}

func isOsisItem(name, jenis string) bool {
	n := strings.ToLower(strings.TrimSpace(name))
	return strings.Contains(n, "osis") || strings.Contains(n, "osim") || strings.Contains(n, "mpk") || strings.Contains(n, "bes")
}

func isPramukaItem(name, jenis string) bool {
	n := strings.ToLower(strings.TrimSpace(name))
	return strings.Contains(n, "pramuka")
}

func isPrestasiAcademicItem(item models.PrestasiItem) bool {
	section := strings.ToLower(strings.TrimSpace(item.Section))
	jenis := strings.ToLower(strings.TrimSpace(item.JenisPrestasi))
	nama := strings.ToLower(strings.TrimSpace(item.Nama))
	return section == "olimpiade" ||
		strings.Contains(jenis, "olimpiade") ||
		strings.Contains(nama, "akademik")
}

func isPrestasiNonAcademicItem(item models.PrestasiItem) bool {
	if isPrestasiTkaItem(item) {
		return false
	}
	if isPrestasiAcademicItem(item) {
		return false
	}

	section := strings.ToLower(strings.TrimSpace(item.Section))
	jenis := strings.ToLower(strings.TrimSpace(item.JenisPrestasi))
	name := strings.ToLower(strings.TrimSpace(item.Nama))
	return section == "olahraga_seni" ||
		strings.Contains(jenis, "non") ||
		(isFixedNonAcademicPrestasi(name, jenis) && !isOsisItem(name, jenis) && !isPramukaItem(name, jenis)) ||
		item.NonAcademicSelected
}

func calculatePrestasiItemScore(
	achievementService AchievementService,
	item models.PrestasiItem,
) int {
	if achievementService == nil {
		return 0
	}

	tmp := &models.Peserta{
		JenisPrestasi:    item.JenisPrestasi,
		TingkatPrestasi:  item.TingkatPrestasi,
		JenisJuara:       item.JenisJuara,
		KategoriPrestasi: item.KategoriPrestasi,
	}
	_, itemScore, _ := achievementService.CalculateScore(tmp)
	if itemScore > 0 {
		return itemScore
	}

	if isFixedNonAcademicPrestasi(item.Nama, item.JenisPrestasi) {
		return 30
	}

	return 0
}

func shouldRemovePrestasiDocForDisabledSection(doc models.PrestasiDoc, academicSelected, nonAcademicSelected bool) bool {
	section := strings.ToLower(strings.TrimSpace(doc.Section))
	name := strings.ToLower(strings.TrimSpace(doc.ItemName))
	jenis := strings.ToLower(strings.TrimSpace(doc.JenisPrestasi))

	isTka := section == "tka" || strings.Contains(name, "tka") || strings.Contains(jenis, "tka")
	isAcademic := section == "olimpiade" || section == "raport" || section == "rapor" || strings.Contains(jenis, "olimpiade")
	isOsis := strings.Contains(name, "osis") || strings.Contains(name, "osim") || strings.Contains(name, "mpk") || strings.Contains(name, "bes")
	isPramuka := strings.Contains(name, "pramuka")
	isNonAcademic := (section == "olahraga_seni" && !isOsis && !isPramuka) || strings.Contains(jenis, "non")

	if isAcademic && !academicSelected {
		return true
	}
	if isTka {
		return false
	}
	if isNonAcademic && !nonAcademicSelected {
		return true
	}
	return false
}

func (s *pesertaServiceImpl) purgeDisabledPrestasiDocs(ctx context.Context, userID int, academicSelected, nonAcademicSelected bool) error {
	docs, err := s.prestasiDocRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return err
	}

	for _, doc := range docs {
		if !shouldRemovePrestasiDocForDisabledSection(doc, academicSelected, nonAcademicSelected) {
			continue
		}
		if err := s.pesertaRepo.DeletePrestasiDoc(ctx, userID, strconv.Itoa(doc.ID)); err != nil {
			return err
		}
	}

	return nil
}

func (s *pesertaServiceImpl) calculateLivePrestasiScores(
	peserta *models.Peserta,
	items []models.PrestasiItem,
) (int, int, int, int, int, float64) {
	akademikScore := peserta.SkorAkademik
	nonAkademikScore := 0
	osisScore := 0
	pramukaScore := 0
	tkaScore := peserta.SkorTKA
	bestAcademicDocScore := 0

	if s.achievementService != nil {
		if peserta.AcademicSelected && peserta.NilaiRaporAvg > 0 {
			akademikScore, _, _ = s.achievementService.CalculateScore(&models.Peserta{
				NilaiRaporAvg: peserta.NilaiRaporAvg,
			})
		}

		if strings.TrimSpace(peserta.KategoriTKA) != "" {
			_, _, total := s.achievementService.CalculateScore(&models.Peserta{
				KategoriTKA: peserta.KategoriTKA,
			})
			tkaScore = int(total)
		}
	}

	for _, item := range items {
		if isPrestasiTkaItem(item) {
			if tkaScore == 0 && strings.TrimSpace(item.KategoriTKA) != "" && s.achievementService != nil {
				_, _, total := s.achievementService.CalculateScore(&models.Peserta{
					KategoriTKA: item.KategoriTKA,
				})
				tkaScore = int(total)
			}
			continue
		}

		score := calculatePrestasiItemScore(s.achievementService, item)
		if score == 0 && item.Nilai > 0 {
			score = int(math.Round(item.Nilai))
		}

		if isPrestasiAcademicItem(item) || item.AcademicSelected {
			if score > bestAcademicDocScore {
				bestAcademicDocScore = score
			}
			continue
		}

		if isOsisItem(item.Nama, item.JenisPrestasi) {
			if score > osisScore {
				osisScore = score
			}
			continue
		}

		if isPramukaItem(item.Nama, item.JenisPrestasi) {
			if score > pramukaScore {
				pramukaScore = score
			}
			continue
		}

		if isPrestasiNonAcademicItem(item) {
			nonAkademikScore += score
		}
	}

	if akademikScore == 0 && bestAcademicDocScore > 0 {
		akademikScore = bestAcademicDocScore
	}

	total := (float64(akademikScore) * 0.7) + (float64(nonAkademikScore + osisScore + pramukaScore) * 0.3) + float64(tkaScore)
	return akademikScore, nonAkademikScore, tkaScore, osisScore, pramukaScore, total
}

func encodePrestasiItems(items []models.PrestasiItem) string {
	if len(items) == 0 {
		return "[]"
	}
	raw, err := json.Marshal(items)
	if err != nil {
		return "[]"
	}
	return string(raw)
}

func decodePrestasiItems(raw string) []models.PrestasiItem {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}

	var items []models.PrestasiItem
	if err := json.Unmarshal([]byte(raw), &items); err != nil {
		return nil
	}
	return items
}

func hasNonEmptyString(value *string) bool {
	return value != nil && strings.TrimSpace(*value) != ""
}

func (s *pesertaServiceImpl) GetProfile(ctx context.Context, userID int) (*models.Peserta, error) {
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("peserta tidak ditemukan: %w", err)
	}

	// Get user untuk mendapatkan IDJalur
	user, err := s.userRepo.FindByID(ctx, userID)
	if err == nil && user != nil {
		peserta.IDJalur = user.IDJalur
	}

	// Pilihan 3 adalah penempatan internal sistem dan tidak ditampilkan ke siswa.
	peserta.IDSekolah3 = nil
	peserta.NamaSekolah3 = ""

	if peserta.Kota == nil || strings.TrimSpace(*peserta.Kota) == "" {
		defaultKota := "Kota Batam"
		peserta.Kota = &defaultKota
	}
	if peserta.Provinsi == nil || strings.TrimSpace(*peserta.Provinsi) == "" {
		defaultProvinsi := "Kepulauan Riau"
		peserta.Provinsi = &defaultProvinsi
	}

	return peserta, nil
}

func (s *pesertaServiceImpl) UpdateDataDiri(ctx context.Context, userID int, req *models.DataDiriRequest) error {
	// Validasi NISN: Wajib untuk SMP, opsional untuk SD
	if p, err := s.pesertaRepo.FindByIDPS(ctx, userID); err == nil {
		if p.Jenjang == "SMP" {
			if req.NISN == nil || strings.TrimSpace(*req.NISN) == "" {
				return errors.New("NISN wajib diisi untuk pendaftar SMP")
			}
		}
	}

	if req.Kota == nil || strings.TrimSpace(*req.Kota) == "" {
		defaultKota := "KOTA BATAM"
		req.Kota = &defaultKota
	} else {
		normalizedKota := strings.ToUpper(strings.TrimSpace(*req.Kota))
		req.Kota = &normalizedKota
	}

	if req.Provinsi == nil || strings.TrimSpace(*req.Provinsi) == "" {
		defaultProvinsi := "KEPULAUAN RIAU"
		req.Provinsi = &defaultProvinsi
	} else {
		normalizedProvinsi := strings.ToUpper(strings.TrimSpace(*req.Provinsi))
		req.Provinsi = &normalizedProvinsi
	}

	if req.Desil < 0 || req.Desil > 5 {
		return errors.New("desil DTSEN harus berada pada rentang 1 sampai 5")
	}
	if req.KurangMampu == 1 && req.Desil == 0 {
		return errors.New("desil DTSEN wajib dipilih untuk jalur afirmasi")
	}

	// 1. Validasi koordinat jika ada
	if req.Lat != nil && req.Long != nil {
		if err := repository.ValidateCoordinates(*req.Lat, *req.Long); err != nil {
			return fmt.Errorf("koordinat tidak valid: %w", err)
		}
	}

	// 2. Fetch user to get jenjang for NIK validation
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return fmt.Errorf("user tidak ditemukan: %w", err)
	}

	// 3. Validasi NIK vs Tanggal Lahir & Jenjang (Poin 10)
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return fmt.Errorf("data peserta tidak ditemukan: %w", err)
	}

	if err := s.pesertaRepo.ValidateNIK(peserta.NIK, user.Jenjang, &req.TanggalLahir); err != nil {
		if !strings.Contains(err.Error(), "NIK dan Tanggal Lahir tidak sesuai") {
			return err
		}
	}

	// 4. Update model fields from request
	peserta.NamaLengkap = strings.ToUpper(strings.TrimSpace(req.NamaLengkap))
	peserta.TempatLahir = strings.ToUpper(strings.TrimSpace(req.TempatLahir))
	peserta.TanggalLahir = req.TanggalLahir
	peserta.JenisKelamin = req.JenisKelamin
	peserta.IDAgama = req.IDAgama
	peserta.NISN = req.NISN

	if req.Alamat != nil {
		addr := strings.ToUpper(strings.TrimSpace(*req.Alamat))
		peserta.Alamat = &addr
	}

	peserta.IDKelurahan = req.IDKelurahan
	peserta.Lat = req.Lat
	peserta.Long = req.Long

	if req.AsalSekolah != nil {
		sch := strings.ToUpper(strings.TrimSpace(*req.AsalSekolah))
		peserta.AsalSekolah = &sch
	}

	peserta.KurangMampu = req.KurangMampu
	peserta.Desil = req.Desil
	peserta.Khusus = req.Khusus

	if req.KeteranganKhusus != nil {
		ket := strings.ToUpper(strings.TrimSpace(*req.KeteranganKhusus))
		peserta.KeteranganKhusus = &ket
	}

	peserta.BerasalDariTK = req.BerasalDariTK

	if req.AsalTK != nil {
		tk := strings.ToUpper(strings.TrimSpace(*req.AsalTK))
		peserta.AsalTK = &tk
	}

	peserta.Kota = req.Kota
	peserta.Provinsi = req.Provinsi
	peserta.GenderConfirm = req.GenderConfirm
	peserta.Transportasi = req.Transportasi

	// Achievement fields from request
	peserta.NilaiRaporAvg = req.NilaiRaporAvg
	peserta.TingkatPrestasi = req.TingkatPrestasi
	peserta.JenisJuara = req.JenisJuara
	peserta.JenisPrestasi = req.JenisPrestasi
	peserta.KategoriPrestasi = req.KategoriPrestasi
	peserta.KategoriTKA = req.KategoriTKA

	// 5. CALCULATE ACHIEVEMENT SCORE (The Magic Happens Here)
	if s.achievementService != nil {
		skorAkad, skorNon, total := s.achievementService.CalculateScore(peserta)
		peserta.SkorAkademik = skorAkad
		peserta.SkorNonAkademik = skorNon
		peserta.TotalSkorPrestasi = total
	}

	// 6. Save to repository
	err = s.pesertaRepo.UpdateDataDiri(ctx, userID, peserta)
	if err != nil {
		return fmt.Errorf("gagal update data diri: %w", err)
	}

	s.checkMissingStepsAndNotify(ctx, userID, "Data Diri")
	ws.GetHub().Broadcast("PROFILE_UPDATED", map[string]interface{}{"idps": userID})

	return nil
}

func (s *pesertaServiceImpl) UpdatePrestasi(ctx context.Context, userID int, req *models.PrestasiRequest) error {
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return fmt.Errorf("data peserta tidak ditemukan: %w", err)
	}

	avg, normalizedBand := normalizePrestasiRapor(req.NilaiRaporAvg, req.RaporBand)
	academicSelected := req.AcademicSelected
	nonAcademicSelected := req.NonAcademicSelected

	if !academicSelected {
		avg = 0
		normalizedBand = ""
	}

	items := make([]models.PrestasiItem, 0, len(req.PrestasiItems))
	for _, item := range req.PrestasiItems {
		if strings.TrimSpace(item.ClientID) == "" {
			item.ClientID = fmt.Sprintf("item-%d", len(items)+1)
		}
		if item.RaporBand == "" {
			item.RaporBand = normalizedBand
		}
		section := strings.ToLower(strings.TrimSpace(item.Section))
		name := strings.ToLower(strings.TrimSpace(item.Nama))
		jenis := strings.ToLower(strings.TrimSpace(item.JenisPrestasi))
		itemIsTkaDoc := section == "tka" || strings.Contains(name, "tka") || strings.Contains(jenis, "tka")
		itemIsAcademicDoc := section == "olimpiade" || strings.Contains(jenis, "olimpiade")
		itemIsOsisDoc := strings.Contains(name, "osis") || strings.Contains(name, "osim") || strings.Contains(name, "mpk") || strings.Contains(name, "bes")
		itemIsPramukaDoc := strings.Contains(name, "pramuka")
		itemIsNonAcademicDoc := (section == "olahraga_seni" && !itemIsOsisDoc && !itemIsPramukaDoc) || strings.Contains(jenis, "non")

		if itemIsAcademicDoc && !academicSelected {
			continue
		}
		if itemIsNonAcademicDoc && !nonAcademicSelected {
			continue
		}

		item.AcademicSelected = itemIsAcademicDoc && academicSelected
		item.NonAcademicSelected = itemIsNonAcademicDoc && nonAcademicSelected
		if itemIsTkaDoc {
			item.AcademicSelected = false
			item.NonAcademicSelected = false
		}
		items = append(items, item)
	}

	katTka := req.KategoriTKA
	if katTka == "" {
		for _, it := range req.PrestasiItems {
			if it.Section == "tka" && it.KategoriTKA != "" {
				katTka = it.KategoriTKA
				break
			}
		}
	}

	if len(items) == 0 && (academicSelected || nonAcademicSelected || strings.TrimSpace(katTka) != "") &&
		(strings.TrimSpace(req.JenisPrestasi) != "" || strings.TrimSpace(req.JenisJuara) != "" || strings.TrimSpace(req.TingkatPrestasi) != "" || katTka != "") {
		items = append(items, models.PrestasiItem{
			ClientID:            "legacy-1",
			Nama:                req.JenisPrestasi,
			AcademicSelected:    academicSelected,
			NonAcademicSelected: nonAcademicSelected,
			RaporBand:           normalizedBand,
			JenisPrestasi:       req.JenisPrestasi,
			TingkatPrestasi:     req.TingkatPrestasi,
			JenisJuara:          req.JenisJuara,
			KategoriPrestasi:    req.KategoriPrestasi,
			KategoriTKA:         katTka,
		})
	}
	req.KategoriTKA = katTka

	scoreAkad := 0
	scoreTKA := 0
	if s.achievementService != nil {
		if academicSelected && avg > 0 {
			tmp := &models.Peserta{NilaiRaporAvg: avg}
			scoreAkad, _, _ = s.achievementService.CalculateScore(tmp)
		}
		if strings.TrimSpace(req.KategoriTKA) != "" {
			tmp := &models.Peserta{KategoriTKA: req.KategoriTKA}
			_, _, total := s.achievementService.CalculateScore(tmp)
			scoreTKA = int(total)
		}
	}

	groupScores := make(map[string]int)
	groupBest := make(map[string]models.PrestasiItem)
	for _, item := range items {
		if strings.TrimSpace(item.JenisPrestasi) == "" && strings.TrimSpace(item.JenisJuara) == "" && strings.TrimSpace(item.TingkatPrestasi) == "" {
			continue
		}
		key := derivePrestasiGroupKey(item)
		normalizedSection := strings.ToLower(strings.TrimSpace(item.Section))
		normalizedJenis := strings.ToLower(strings.TrimSpace(item.JenisPrestasi))
		normalizedNama := strings.ToLower(strings.TrimSpace(item.Nama))
		itemIsTkaDoc := normalizedSection == "tka" ||
			strings.Contains(normalizedNama, "tka") ||
			strings.Contains(normalizedJenis, "tka")
		itemIsAcademicDoc := normalizedSection == "olimpiade" ||
			strings.Contains(normalizedJenis, "olimpiade")
		itemIsOsisDoc := strings.Contains(normalizedNama, "osis") || strings.Contains(normalizedNama, "osim") || strings.Contains(normalizedNama, "mpk") || strings.Contains(normalizedNama, "bes")
		itemIsPramukaDoc := strings.Contains(normalizedNama, "pramuka")
		itemIsNonAcademicDoc := (normalizedSection == "olahraga_seni" && !itemIsOsisDoc && !itemIsPramukaDoc) || strings.Contains(normalizedJenis, "non")
		if itemIsAcademicDoc && !academicSelected {
			continue
		}
		if itemIsNonAcademicDoc && !nonAcademicSelected {
			continue
		}
		item.AcademicSelected = itemIsAcademicDoc && academicSelected
		item.NonAcademicSelected = itemIsNonAcademicDoc && nonAcademicSelected
		if itemIsTkaDoc {
			continue
		}
		itemScore := calculatePrestasiItemScore(s.achievementService, item)
		if current, ok := groupScores[key]; !ok || itemScore > current {
			groupScores[key] = itemScore
			groupBest[key] = item
		}
	}

	scoreNon := 0
	bestItem := models.PrestasiItem{}
	bestItemScore := -1
	for key, val := range groupScores {
		scoreNon += val
		if val > bestItemScore {
			bestItemScore = val
			bestItem = groupBest[key]
		}
	}

	if bestItemScore < 0 {
		bestItem = models.PrestasiItem{
			JenisPrestasi:    req.JenisPrestasi,
			TingkatPrestasi:  req.TingkatPrestasi,
			JenisJuara:       req.JenisJuara,
			KategoriPrestasi: req.KategoriPrestasi,
		}
	}

	peserta.NilaiRaporAvg = avg
	peserta.AcademicSelected = academicSelected
	peserta.NonAcademicSelected = nonAcademicSelected
	peserta.RaporBand = normalizedBand

	// Hanya set complete_prestasi=1 jika ada minimal 1 dokumen diunggah
	existingDocs, _ := s.prestasiDocRepo.FindByIDPS(ctx, userID)
	berkasRaport := ""
	if peserta.BerkasRaport != nil {
		berkasRaport = *peserta.BerkasRaport
	}
	hasDoc := len(existingDocs) > 0 || strings.TrimSpace(berkasRaport) != ""
	if hasDoc {
		peserta.CompletePrestasi = 1
	} else {
		peserta.CompletePrestasi = 0
	}
	peserta.PrestasiItemsJSON = encodePrestasiItems(items)
	peserta.TingkatPrestasi = bestItem.TingkatPrestasi
	peserta.JenisJuara = bestItem.JenisJuara
	peserta.JenisPrestasi = bestItem.JenisPrestasi
	peserta.KategoriPrestasi = bestItem.KategoriPrestasi
	peserta.KategoriTKA = req.KategoriTKA
	peserta.SkorAkademik = scoreAkad
	peserta.SkorNonAkademik = scoreNon
	peserta.SkorTKA = scoreTKA
	peserta.TotalSkorPrestasi = float64(scoreAkad) + float64(scoreNon) + float64(scoreTKA)

	if err := s.pesertaRepo.UpdatePrestasi(ctx, userID, peserta); err != nil {
		return err
	}
	
	// STOP destructive purging. We want to keep documents even if section is disabled.
	// if err := s.purgeDisabledPrestasiDocs(ctx, userID, academicSelected, nonAcademicSelected); err != nil {
	// 	return err
	// }

	if err := s.RecalculatePrestasiScore(ctx, userID); err != nil {
		return err
	}

	ws.GetHub().Broadcast("PRESTASI_UPDATED", map[string]interface{}{"idps": userID})
	return nil
}

func (s *pesertaServiceImpl) UpdatePerwalian(ctx context.Context, userID int, req *models.PerwalianRequest) error {
	statusAyah := strings.ToLower(strings.TrimSpace(req.StatusAyah))
	if statusAyah == "" {
		statusAyah = "hidup"
	}
	statusIbu := strings.ToLower(strings.TrimSpace(req.StatusIbu))
	if statusIbu == "" {
		statusIbu = "hidup"
	}

	validateNik := func(label string, status string, nik *string) error {
		status = strings.ToLower(strings.TrimSpace(status))
		if status == "" {
			status = "hidup"
		}

		if nik == nil {
			if status == "meninggal" {
				return nil
			}
			return fmt.Errorf("NIK %s wajib diisi", label)
		}

		value := strings.TrimSpace(*nik)
		if value == "" {
			if status == "meninggal" {
				return nil
			}
			return fmt.Errorf("NIK %s wajib diisi", label)
		}

		if len(value) != 16 {
			if status == "meninggal" {
				return fmt.Errorf("NIK %s harus 16 digit jika diisi", label)
			}
			return fmt.Errorf("NIK %s harus 16 digit", label)
		}

		return nil
	}

	// 1. Validasi Ayah (opsional). Jika status meninggal, semua field boleh kosong.
	hasAyahData := req.NamaAyah != nil && *req.NamaAyah != ""
	if hasAyahData && statusAyah != "meninggal" {
		if req.PekerjaanAyah == nil || *req.PekerjaanAyah == 0 {
			return errors.New("pekerjaan ayah wajib dipilih")
		}
		if req.PendidikanAyah == nil || *req.PendidikanAyah == 0 {
			return errors.New("pendidikan terakhir ayah wajib dipilih")
		}
		if req.NoHPAyah == nil || *req.NoHPAyah == "" {
			return errors.New("nomor HP ayah wajib diisi")
		}
		if req.AlamatAyah == nil || *req.AlamatAyah == "" {
			return errors.New("alamat domisili ayah wajib diisi")
		}
		if err := validateNik("ayah", req.StatusAyah, req.NIKAyah); err != nil {
			return err
		}
	}

	// 2. Validasi Ibu (opsional). Jika status meninggal, semua field boleh kosong.
	hasIbuData := req.NamaIbu != nil && *req.NamaIbu != ""
	if hasIbuData && statusIbu != "meninggal" {
		if req.PekerjaanIbu == nil || *req.PekerjaanIbu == 0 {
			return errors.New("pekerjaan ibu wajib dipilih")
		}
		if req.PendidikanIbu == nil || *req.PendidikanIbu == 0 {
			return errors.New("pendidikan terakhir ibu wajib dipilih")
		}
		if req.NoHPIbu == nil || *req.NoHPIbu == "" {
			return errors.New("nomor HP ibu wajib diisi")
		}
		if req.AlamatIbu == nil || *req.AlamatIbu == "" {
			return errors.New("alamat domisili ibu wajib diisi")
		}
		if err := validateNik("ibu", req.StatusIbu, req.NIKIbu); err != nil {
			return err
		}
	}

	if req.NIKAyah != nil && req.NIKIbu != nil {
		nikAyah := strings.TrimSpace(*req.NIKAyah)
		nikIbu := strings.TrimSpace(*req.NIKIbu)
		if nikAyah != "" && nikIbu != "" && nikAyah == nikIbu {
			return errors.New("NIK ayah dan NIK ibu tidak boleh sama")
		}
	}

	// Normalisasi teks ke UPPERCASE
	if req.NamaAyah != nil {
		nama := strings.ToUpper(strings.TrimSpace(*req.NamaAyah))
		req.NamaAyah = &nama
	}
	if req.NamaIbu != nil {
		nama := strings.ToUpper(strings.TrimSpace(*req.NamaIbu))
		req.NamaIbu = &nama
	}
	if req.AlamatAyah != nil {
		alamat := strings.ToUpper(strings.TrimSpace(*req.AlamatAyah))
		req.AlamatAyah = &alamat
	}
	if req.AlamatIbu != nil {
		alamat := strings.ToUpper(strings.TrimSpace(*req.AlamatIbu))
		req.AlamatIbu = &alamat
	}

	if err := s.pesertaRepo.UpdatePerwalian(ctx, userID, req); err != nil {
		return fmt.Errorf("gagal update data perwalian: %w", err)
	}

	s.checkMissingStepsAndNotifyWithParents(ctx, userID, "Data Orang Tua / Wali")
	ws.GetHub().Broadcast("PARENTS_UPDATED", map[string]interface{}{"idps": userID})

	return nil
}

func (s *pesertaServiceImpl) checkMissingStepsAndNotifyWithParents(ctx context.Context, userID int, stepName string) {
	s.checkMissingStepsAndNotify(ctx, userID, stepName)
	if s.notificationService == nil {
		return
	}

	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return
	}

	noPendaftaran := peserta.NoPendaftaran
	msgTemplate := fmt.Sprintf(
		"ðŸ“¢ *Informasi SPMB Batam*\n\nAnda menerima pesan ini sebagai orang tua/wali dari:\n*%s* (No. Daftar: %s)\n\nâœ… Data Orang Tua telah berhasil diperbarui di sistem SPMB.",
		peserta.NamaLengkap, noPendaftaran,
	)

	parentDetails := make(map[string]string)
	if peserta.NoHPAyah != nil {
		parentDetails["no_hp_ayah"] = *peserta.NoHPAyah
	}
	if peserta.NoHPIbu != nil {
		parentDetails["no_hp_ibu"] = *peserta.NoHPIbu
	}

	go func() {
		_ = s.notificationService.SendSimpleWhatsApp(context.Background(), "", msgTemplate, parentDetails)
	}()
}

func (s *pesertaServiceImpl) UploadBerkas(ctx context.Context, userID int, berkas *models.BerkasRequest) error {
	err := s.pesertaRepo.UpdateBerkas(ctx, userID, berkas)
	if err != nil {
		return fmt.Errorf("gagal upload berkas: %w", err)
	}

	if berkas != nil && berkas.Raport != nil && strings.TrimSpace(berkas.Raport.FilePath) != "" {
		raportDoc := &models.PrestasiDoc{
			IDPS:             userID,
			ClientID:         "raport-upload",
			ItemName:         "Rata-rata Rapor",
			Section:          "raport",
			GroupKey:         "raport",
			FileURL:          berkas.Raport.FilePath,
			OriginalFilename: strings.TrimSpace(berkas.Raport.NamaBerkas),
		}
		if raportDoc.OriginalFilename == "" {
			raportDoc.OriginalFilename = "raport"
		}

		if err := s.pesertaRepo.SavePrestasiDoc(ctx, raportDoc); err != nil {
			return fmt.Errorf("gagal sinkron dokumen rapor prestasi: %w", err)
		}
	}

	s.checkMissingStepsAndNotify(ctx, userID, "Dokumen Persyaratan")
	ws.GetHub().Broadcast("DOCUMENTS_UPDATED", map[string]interface{}{"idps": userID})
	return nil
}

func (s *pesertaServiceImpl) SelectSchool(ctx context.Context, userID int, req *models.SchoolSelectionRequest) error {
	completeDataDiri, _, err := s.syncParticipantCompletionFlags(ctx, userID)
	if err != nil {
		return err
	}

	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return err
	}

	if completeDataDiri != 1 {
		return errors.New("data diri belum lengkap, silakan lengkapi data diri terlebih dahulu")
	}

	currentJalurID := 0
	if req.IDJalur != nil && *req.IDJalur > 0 {
		currentJalurID = int(*req.IDJalur)
	} else if peserta.IDJalur != nil {
		currentJalurID = int(*peserta.IDJalur)
	}

	if currentJalurID == 0 {
		return errors.New("jalur pendaftaran belum dipilih")
	}

	jalurName, _ := s.pesertaRepo.GetJalurName(ctx, currentJalurID)
	isIrisanBased := isIrisanBasedJalur(jalurName)

	if isIrisanBased && (peserta.IDKelurahan == nil || *peserta.IDKelurahan == 0) {
		return errors.New("kelurahan belum tersedia untuk validasi cakupan")
	}

	sekolah1, sekolah2, sekolah3 := 0, 0, 0
	if req.IDSekolah1 != nil {
		sekolah1 = *req.IDSekolah1
	}
	if req.IDSekolah2 != nil {
		sekolah2 = *req.IDSekolah2
	}

	// Retain existing school 3 if it exists (auto-assigned), don't let participant change/clear it
	if peserta.IDSekolah3 != nil {
		sekolah3 = *peserta.IDSekolah3
	}

	jalurID := currentJalurID

	// Validate Jalur Period
	if err := s.periodService.ValidateJalurPeriod(ctx, jalurID, peserta.Jenjang); err != nil {
		return err
	}

	err = s.pesertaRepo.UpdatePilihanSekolah(ctx, userID, sekolah1, sekolah2, sekolah3, jalurID)
	if err != nil {
		return err
	}

	err = s.userRepo.UpdateSchoolAndJalur(ctx, userID, sekolah1, jalurID)
	if err != nil {
		return err
	}

	s.checkMissingStepsAndNotify(ctx, userID, "Pilihan Sekolah")
	ws.GetHub().Broadcast("SCHOOL_UPDATED", map[string]interface{}{"id": sekolah1})
	return nil
}

func (s *pesertaServiceImpl) KonfirmasiPendaftaran(ctx context.Context, userID int) error {
	completeDataDiri, _, err := s.syncParticipantCompletionFlags(ctx, userID)
	if err != nil {
		return err
	}
	_, err = s.SyncCompleteBerkasStatus(ctx, userID)
	if err != nil {
		return err
	}

	if completeDataDiri != 1 {
		return errors.New("data pendaftaran belum lengkap")
	}

	err = s.pesertaRepo.UpdateKonfirmasi(ctx, userID)
	if err != nil {
		return err
	}

	// Mark berkas as complete since documents are optional
	_ = s.pesertaRepo.UpdateCompleteBerkasStatus(ctx, userID, 1)

	s.checkMissingStepsAndNotify(ctx, userID, "Konfirmasi Akhir Pendaftaran")
	return nil
}

func (s *pesertaServiceImpl) SelectJalur(ctx context.Context, userID int, idJalur int) error {
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return err
	}

	// Validate Jalur Period
	if err := s.periodService.ValidateJalurPeriod(ctx, idJalur, user.Jenjang); err != nil {
		return err
	}

	if err := s.userRepo.UpdateJalur(ctx, userID, idJalur); err != nil {
		return err
	}
	if err := s.pesertaRepo.UpdateJalur(ctx, userID, idJalur); err != nil {
		return err
	}
	s.checkMissingStepsAndNotify(ctx, userID, "Pilih Jalur")
	return nil
}

func (s *pesertaServiceImpl) GetStatus(ctx context.Context, userID int) (*models.StatusResponse, error) {
	_, _, _ = s.syncParticipantCompletionFlags(ctx, userID)
	_, _ = s.SyncCompleteBerkasStatus(ctx, userID)
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return nil, err
	}
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	derivedStatusBerkas := strings.ToUpper(strings.TrimSpace(peserta.StatusBerkas))
	derivedCatatanBerkas := ""
	if peserta.CatatanBerkas != nil {
		derivedCatatanBerkas = strings.TrimSpace(*peserta.CatatanBerkas)
	}

	if derivedStatusBerkas == "" || derivedStatusBerkas == "PENDING" {
		if docs, err := s.berkasRepo.GetBerkasByPesertaID(ctx, userID); err == nil && len(docs) > 0 {
			requiredMaster, _ := s.berkasRepo.GetAllMasterBerkas(ctx, true, int32PtrToIntPtr(user.IDJalur))
			requiredMap := make(map[int]bool, len(requiredMaster))
			for _, master := range requiredMaster {
				if master.IsRequired {
					requiredMap[master.ID] = true
				}
			}

			uploadedMap := make(map[int]*models.PesertaBerkas, len(docs))
			rejectedNotes := make([]string, 0)
			hasAnyRejection := false
			allRequiredVerified := len(requiredMap) > 0

			for _, doc := range docs {
				uploadedMap[doc.IDBerkas] = doc
				switch strings.ToUpper(strings.TrimSpace(doc.Status)) {
				case "REJECTED", "DITOLAK":
					hasAnyRejection = true
					note := strings.TrimSpace(doc.CatatanAdmin)
					if note == "" {
						note = "Dokumen perlu diperbaiki"
					}
					if doc.MasterBerkas.NamaBerkas != "" {
						rejectedNotes = append(rejectedNotes, fmt.Sprintf("%s: %s", doc.MasterBerkas.NamaBerkas, note))
					} else {
						rejectedNotes = append(rejectedNotes, note)
					}
				}
			}

			for requiredID := range requiredMap {
				doc, ok := uploadedMap[requiredID]
				if !ok {
					allRequiredVerified = false
					break
				}
				switch strings.ToUpper(strings.TrimSpace(doc.Status)) {
				case "VERIFIED", "TERVERIFIKASI", "DITERIMA", "APPROVED":
				default:
					allRequiredVerified = false
				}
				if !allRequiredVerified {
					break
				}
			}

			if hasAnyRejection {
				derivedStatusBerkas = "REVISI"
				if derivedCatatanBerkas == "" && len(rejectedNotes) > 0 {
					derivedCatatanBerkas = strings.Join(rejectedNotes, "\n")
				}
			} else if allRequiredVerified {
				derivedStatusBerkas = "TERVERIFIKASI"
			}
		}
	}

	settings, err := s.masterRepo.GetSystemSettings(ctx)
	if err != nil {
		settings = &models.SystemSetting{AnnouncementOpen: false}
	}

	effectiveJalurID := peserta.IDJalur
	if effectiveJalurID == nil {
		effectiveJalurID = user.IDJalur
	}

	response := &models.StatusResponse{
		IDPS: int(peserta.IDPS), NoPendaftaran: peserta.NoPendaftaran, NamaLengkap: peserta.NamaLengkap,
		Jenjang: user.Jenjang, StatusBerkas: derivedStatusBerkas, CatatanBerkas: peserta.CatatanBerkas,
		StatusBiodata: peserta.StatusBiodata, AlasanBiodata: peserta.AlasanBiodata,
		StatusOrangTua: peserta.StatusOrangTua, AlasanOrangTua: peserta.AlasanOrangTua,
		StatusAlamat: peserta.StatusAlamat, AlasanAlamat: peserta.AlasanAlamat,
		CompleteDataDiri: peserta.CompleteDataDiri, CompletePerwalian: peserta.CompletePerwalian, CompleteBerkas: peserta.CompleteBerkas, CompletePrestasi: peserta.CompletePrestasi,
		IDSekolah1: peserta.IDSekolah1, IDSekolah2: peserta.IDSekolah2, SelfKonfirmation: peserta.SelfKonfirmation, IDJalur: effectiveJalurID,
		AcademicSelected:    peserta.AcademicSelected,
		NonAcademicSelected: peserta.NonAcademicSelected,
		RaporBand:           peserta.RaporBand,
		NilaiRaporAvg:       peserta.NilaiRaporAvg,
		SkorAkademik:        peserta.SkorAkademik,
		SkorNonAkademik:     peserta.SkorNonAkademik,
		SkorTKA:             peserta.SkorTKA,
		SkorOSIS:            peserta.SkorOSIS,
		SkorPramuka:         peserta.SkorPramuka,
		TotalSkorPrestasi:   peserta.TotalSkorPrestasi,
		TingkatPrestasi:     peserta.TingkatPrestasi,
		JenisJuara:          peserta.JenisJuara,
		JenisPrestasi:       peserta.JenisPrestasi,
		KategoriPrestasi:    peserta.KategoriPrestasi,
		KategoriTKA:         peserta.KategoriTKA,
		IDSekolah3:          nil,
		NamaSekolah3:        "",
		RaportUrl: func() string {
			if peserta.BerkasRaport != nil {
				return *peserta.BerkasRaport
			}
			return ""
		}(),
	}

	response.PrestasiItems = decodePrestasiItems(peserta.PrestasiItemsJSON)
	if s.adminSekolahService != nil {
		if prestasiNilai, err := s.adminSekolahService.GetNilaiPrestasi(ctx, userID); err == nil {
			response.PrestasiNilai = prestasiNilai
		}
	}

	if effectiveJalurID != nil {
		response.NamaJalur, _ = s.pesertaRepo.GetJalurName(ctx, int(*effectiveJalurID))
	}
	if peserta.IDSekolah1 != nil {
		response.NamaSekolah1, _ = s.pesertaRepo.GetSekolahName(ctx, *peserta.IDSekolah1)
	}
	if peserta.IDSekolah2 != nil {
		response.NamaSekolah2, _ = s.pesertaRepo.GetSekolahName(ctx, *peserta.IDSekolah2)
	}
	if derivedCatatanBerkas != "" {
		response.CatatanBerkas = &derivedCatatanBerkas
	}
	response.PrestasiItems = decodePrestasiItems(peserta.PrestasiItemsJSON)
	if len(response.PrestasiItems) == 0 {
		if docStatuses, err := s.GetPrestasiDocStatuses(ctx, userID); err == nil {
			response.PrestasiItems = make([]models.PrestasiItem, 0, len(docStatuses))
			for _, doc := range docStatuses {
				response.PrestasiItems = append(response.PrestasiItems, models.PrestasiItem{
					ClientID:         doc.ClientID,
					DocID:            doc.ID,
					Nama:             doc.ItemName,
					GroupKey:         doc.GroupKey,
					JenisPrestasi:    doc.JenisPrestasi,
					TingkatPrestasi:  doc.TingkatPrestasi,
					JenisJuara:       doc.JenisJuara,
					KategoriPrestasi: doc.KategoriPrestasi,
					KategoriTKA:      doc.KategoriTKA,
					FileURL:          doc.FileURL,
					OriginalFilename: doc.OriginalFilename,
					Catatan:          doc.Catatan,
					Nilai:            doc.Nilai,
					Status: func() string {
						if doc.SuperAdminVerified {
							return "VERIFIED"
						}
						if doc.SekolahVerified {
							return "VERIFIED"
						}
						if strings.TrimSpace(doc.Catatan) != "" {
							return "REJECTED"
						}
						return "PENDING"
					}(),
				})
			}
		}
	}

	liveAkademik, liveNonAkademik, liveTKA, liveOSIS, livePramuka, liveTotal := s.calculateLivePrestasiScores(peserta, response.PrestasiItems)
	if len(response.PrestasiItems) > 0 || liveAkademik > 0 || liveNonAkademik > 0 || liveTKA > 0 || liveOSIS > 0 || livePramuka > 0 {
		response.SkorAkademik = liveAkademik
		response.SkorNonAkademik = liveNonAkademik
		response.SkorTKA = liveTKA
		response.SkorOSIS = liveOSIS
		response.SkorPramuka = livePramuka
		response.TotalSkorPrestasi = liveTotal
	}

	annOpen := settings.AnnouncementOpen
	if cfg, err := s.masterRepo.GetAnnouncementConfigFor(ctx, int32PtrToIntPtr(user.IDJalur), user.Jenjang); err == nil && cfg != nil {
		annOpen = cfg.IsOpen
		response.TanggalKelulusan = cfg.TanggalKelulusan
		response.TanggalDiterima = cfg.TanggalDiterima
		response.TanggalDitolak = cfg.TanggalDitolak
		response.Keterangan = cfg.Keterangan
	}
	response.PengumumanTerbuka = annOpen

	// Get prestasi document statuses
	docStatuses, _ := s.GetPrestasiDocStatuses(ctx, userID)
	response.PrestasiDocStatuses = docStatuses

	return response, nil
}

func (s *pesertaServiceImpl) GetMyRanking(ctx context.Context, userID int) ([]models.MyRankingResponse, error) {
	if s.adminSekolahService == nil {
		return nil, errors.New("service ranking tidak tersedia")
	}
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return nil, err
	}
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	if peserta.SelfKonfirmation != 1 {
		return nil, errors.New("belum konfirmasi pendaftaran")
	}
	if user.IDJalur == nil {
		return nil, errors.New("belum memilih jalur")
	}

	jalurID := *user.IDJalur
	var results []models.MyRankingResponse
	sekolahIDs := []int{}
	if peserta.IDSekolah1 != nil && *peserta.IDSekolah1 > 0 {
		sekolahIDs = append(sekolahIDs, *peserta.IDSekolah1)
	}
	if peserta.IDSekolah2 != nil && *peserta.IDSekolah2 > 0 {
		sekolahIDs = append(sekolahIDs, *peserta.IDSekolah2)
	}

	for _, sid := range sekolahIDs {
		res, err := s.adminSekolahService.GetRankingPeserta(ctx, sid, int(jalurID))
		if err != nil {
			continue
		}
		for _, item := range res.Ranking {
			if item.IDPS == userID {
				results = append(results, models.MyRankingResponse{
					Ranking: item.Ranking, Total: res.Total, Kuota: res.Kuota,
					StatusRanking: item.StatusRanking, JarakKm: item.JarakKm, JarakDisplay: item.JarakDisplay,
					NamaJalur: res.Jalur.Nama, NamaSekolah: res.Sekolah.Nama,
					IsDistanceBased: isDistanceBasedJalur(res.Jalur.Nama),
				})
				break
			}
		}
	}
	return results, nil
}

func (s *pesertaServiceImpl) GetStatusDiterima(ctx context.Context, userID int) (*models.SekolahDiterima, error) {
	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	annOpen := false
	if cfg, err := s.masterRepo.GetAnnouncementConfigFor(ctx, int32PtrToIntPtr(user.IDJalur), user.Jenjang); err == nil && cfg != nil {
		annOpen = cfg.IsOpen
	} else {
		settings, _ := s.masterRepo.GetSystemSettings(ctx)
		if settings != nil {
			annOpen = settings.AnnouncementOpen
		}
	}

	if !annOpen {
		return nil, errors.New("pengumuman belum dibuka")
	}

	return s.pesertaRepo.GetStatusDiterima(ctx, userID)
}

func (s *pesertaServiceImpl) ValidateAge(tanggalLahir time.Time, jenjang string) error {
	return s.pesertaRepo.ValidateAge(tanggalLahir, jenjang)
}

func (s *pesertaServiceImpl) ValidateNIK(nik, jenjang string, tanggalLahir *time.Time) error {
	return s.pesertaRepo.ValidateNIK(nik, jenjang, tanggalLahir)
}

func (s *pesertaServiceImpl) SyncCompleteBerkasStatus(ctx context.Context, userID int) (int, error) {
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return 0, err
	}

	if peserta.SelfKonfirmation == 1 {
		return peserta.CompleteBerkas, nil
	}

	user, err := s.userRepo.FindByID(ctx, userID)
	if err != nil {
		return 0, err
	}
	allMaster, err := s.berkasRepo.GetAllMasterBerkas(ctx, true, int32PtrToIntPtr(user.IDJalur))
	if err != nil {
		return 0, err
	}
	allUploaded, err := s.berkasRepo.GetBerkasByPesertaID(ctx, userID)
	if err != nil {
		return 0, err
	}

	uploadedMap := make(map[int]bool)
	for _, b := range allUploaded {
		uploadedMap[b.IDBerkas] = true
	}

	complete := 1
	for _, m := range allMaster {
		if !m.IsRequired {
			continue
		}
		if !uploadedMap[m.ID] {
			complete = 0
			break
		}
	}

	_ = s.pesertaRepo.UpdateCompleteBerkasStatus(ctx, userID, complete)
	return complete, nil
}

func (s *pesertaServiceImpl) SyncAndNotify(ctx context.Context, userID int, stepName string) {
	s.checkMissingStepsAndNotify(ctx, userID, stepName)
}

func (s *pesertaServiceImpl) NotifyBerkasStatusChange(ctx context.Context, userID int, docName, status, note string) error {
	if s.notificationService == nil {
		return nil
	}

	peserta, err := s.GetProfile(ctx, userID)
	if err != nil {
		return err
	}

	statusUpper := strings.ToUpper(strings.TrimSpace(status))
	if statusUpper == "" {
		return nil
	}

	var title string
	var content string
	var waStatus string

	switch statusUpper {
	case "VERIFIED", "TERVERIFIKASI", "DITERIMA", "APPROVED":
		title = "Berkas Diverifikasi"
		waStatus = "Diverifikasi"
		content = fmt.Sprintf("Dokumen %s telah diverifikasi.", docName)
	case "REJECTED", "DITOLAK", "REVISI":
		title = "Berkas Perlu Revisi"
		waStatus = "Perlu Revisi"
		if strings.TrimSpace(note) != "" {
			content = fmt.Sprintf("Dokumen %s perlu revisi. Catatan: %s", docName, note)
		} else {
			content = fmt.Sprintf("Dokumen %s perlu revisi.", docName)
		}
	default:
		return nil
	}

	parentDetails := map[string]string{}
	if peserta.NoHPAyah != nil && strings.TrimSpace(*peserta.NoHPAyah) != "" {
		parentDetails["no_hp_ayah"] = strings.TrimSpace(*peserta.NoHPAyah)
	}
	if peserta.NoHPIbu != nil && strings.TrimSpace(*peserta.NoHPIbu) != "" {
		parentDetails["no_hp_ibu"] = strings.TrimSpace(*peserta.NoHPIbu)
	}

	_ = s.notificationService.CreateAppNotification(ctx, userID, title, content, "berkas")

	if peserta.NoHP != nil && strings.TrimSpace(*peserta.NoHP) != "" {
		_ = s.notificationService.SendStatusUpdateNotification(
			ctx,
			strings.TrimSpace(*peserta.NoHP),
			peserta.NamaLengkap,
			waStatus,
			content,
			parentDetails,
		)
	}

	return nil
}

func (s *pesertaServiceImpl) syncParticipantCompletionFlags(ctx context.Context, userID int) (int, int, error) {
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return 0, 0, err
	}

	d, p := 0, 0

	// Data diri dianggap lengkap hanya jika field inti sudah terisi.
	if strings.TrimSpace(peserta.NamaLengkap) != "" &&
		strings.TrimSpace(peserta.TempatLahir) != "" &&
		!peserta.TanggalLahir.IsZero() &&
		strings.TrimSpace(peserta.JenisKelamin) != "" &&
		peserta.IDAgama > 0 &&
		hasNonEmptyString(peserta.Alamat) &&
		peserta.IDKelurahan != nil && *peserta.IDKelurahan > 0 {
		d = 1
	}

	// Perwalian lengkap jika ada identitas wali/orang tua yang masuk akal.
	if hasNonEmptyString(peserta.NamaAyah) ||
		hasNonEmptyString(peserta.NamaIbu) ||
		hasNonEmptyString(peserta.NoHPAyah) ||
		hasNonEmptyString(peserta.NoHPIbu) ||
		hasNonEmptyString(peserta.NoHP) ||
		strings.EqualFold(strings.TrimSpace(peserta.StatusAyah), "meninggal") ||
		strings.EqualFold(strings.TrimSpace(peserta.StatusIbu), "meninggal") {
		p = 1
	}

	// Jika user sudah pernah submit form perwalian, jangan otomatis di-reset ke 0.
	if peserta.CompletePerwalian == 1 {
		p = 1
	}

	if peserta.CompleteDataDiri != d || peserta.CompletePerwalian != p {
		_ = s.pesertaRepo.UpdateCompletionFlags(ctx, userID, d, p)
	}
	return d, p, nil
}

func (s *pesertaServiceImpl) checkMissingStepsAndNotify(ctx context.Context, userID int, stepName string) {
	if s.notificationService == nil {
		return
	}
	peserta, _ := s.pesertaRepo.FindByIDPS(ctx, userID)
	user, _ := s.userRepo.FindByID(ctx, userID)

	missing := ""
	if user.IDJalur == nil {
		missing += "- Pilih Jalur\n"
	}
	if peserta.CompleteDataDiri == 0 {
		missing += "- Data Diri\n"
	}
	if peserta.CompleteBerkas == 0 {
		missing += "- Unggah Berkas\n"
	}

	go func() {
		_ = s.notificationService.SendRegistrationProgressNotification(
			context.Background(), "", "", peserta.NamaLengkap, user.NIK, stepName, missing, "", nil, "", nil,
		)
	}()
}

func (s *pesertaServiceImpl) UpdatePhoto(ctx context.Context, userID int, photoURL string) error {
	return s.pesertaRepo.UpdatePhoto(ctx, userID, photoURL)
}

func (s *pesertaServiceImpl) GetParentData(ctx context.Context, nik string) (map[string]interface{}, error) {
	return s.pesertaRepo.FindParentByNIK(ctx, nik)
}

func (s *pesertaServiceImpl) SavePrestasiDoc(ctx context.Context, userID int, doc *models.PrestasiDoc) error {
	return s.SavePrestasiDocWithSelection(ctx, userID, doc, true, true) // Default behavior
}

func (s *pesertaServiceImpl) SavePrestasiDocWithSelection(ctx context.Context, userID int, doc *models.PrestasiDoc, academicSelected, nonAcademicSelected bool) error {
	if doc == nil {
		return errors.New("dokumen prestasi tidak boleh kosong")
	}
	doc.IDPS = userID

	// Update selection flags in database first
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err == nil && peserta != nil {
		peserta.AcademicSelected = academicSelected
		peserta.NonAcademicSelected = nonAcademicSelected
		_ = s.pesertaRepo.UpdatePrestasi(ctx, userID, peserta)
	}

	if err := s.pesertaRepo.SavePrestasiDoc(ctx, doc); err != nil {
		return err
	}
	return s.RecalculatePrestasiScore(ctx, userID)
}

func (s *pesertaServiceImpl) DeletePrestasiDoc(ctx context.Context, userID int, docID string) error {
	if err := s.pesertaRepo.DeletePrestasiDoc(ctx, userID, docID); err != nil {
		return err
	}
	return s.RecalculatePrestasiScore(ctx, userID)
}

func (s *pesertaServiceImpl) GetPrestasiDocStatus(ctx context.Context, userID int) (*models.PrestasiDocStatus, error) {
	return s.pesertaRepo.GetPrestasiDocStatus(ctx, userID)
}

func (s *pesertaServiceImpl) GetPrestasiDocStatuses(ctx context.Context, userID int) ([]models.PrestasiDocStatus, error) {
	return s.pesertaRepo.GetPrestasiDocStatuses(ctx, userID)
}

func (s *pesertaServiceImpl) SetCompletePrestasiStatus(ctx context.Context, userID int, status int) error {
	return s.pesertaRepo.UpdateCompletePrestasiStatus(ctx, userID, status)
}

func (s *pesertaServiceImpl) GetAllPrestasiDocs(ctx context.Context, userID int) ([]models.PrestasiDoc, error) {
	return s.prestasiDocRepo.FindByIDPS(ctx, userID)
}

func (s *pesertaServiceImpl) GetPrestasiNilai(ctx context.Context, userID int) ([]models.PrestasiNilai, error) {
	if s.adminSekolahService == nil {
		return nil, errors.New("service nilai prestasi tidak tersedia")
	}
	return s.adminSekolahService.GetNilaiPrestasi(ctx, userID)
}

func (s *pesertaServiceImpl) UpdatePrestasiDocSelection(ctx context.Context, userID int, docID int, req *models.PrestasiDocSelectionRequest) error {
	// Ownership check
	doc, err := s.prestasiDocRepo.FindByID(ctx, docID)
	if err != nil {
		return err
	}
	if doc == nil || doc.IDPS != userID {
		return errors.New("dokumen tidak ditemukan")
	}
	if err := s.prestasiDocRepo.UpdateSelection(ctx, docID, req.StudentAcademicSelected, req.StudentNonAcademicSelected); err != nil {
		return err
	}
	return s.RecalculatePrestasiScore(ctx, userID)
}

func (s *pesertaServiceImpl) UpdatePrestasiSelection(ctx context.Context, userID int, academicSelected, nonAcademicSelected bool) error {
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return err
	}
	peserta.AcademicSelected = academicSelected
	peserta.NonAcademicSelected = nonAcademicSelected
	if !academicSelected {
		peserta.NilaiRaporAvg = 0
		peserta.RaporBand = ""
		peserta.SkorAkademik = 0
	}
	if !nonAcademicSelected {
		peserta.SkorNonAkademik = 0
	}
	if err := s.pesertaRepo.UpdatePrestasi(ctx, userID, peserta); err != nil {
		return err
	}
	
	// STOP destructive purging
	// if err := s.purgeDisabledPrestasiDocs(ctx, userID, academicSelected, nonAcademicSelected); err != nil {
	// 	return err
	// }

	return s.RecalculatePrestasiScore(ctx, userID)
}

// RecalculatePrestasiScore recalculates peserta total prestasi score from verified prestasi documents
// Implements JUKNIS requirement: accumulates scores from different competitions, prevents double-counting
// Separates academic scores (from rapor or academic-selected docs) from non-academic scores
func (s *pesertaServiceImpl) RecalculatePrestasiScore(ctx context.Context, userID int) error {
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return err
	}

	allDocs, err := s.prestasiDocRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return err
	}

	var pureNonAkademik float64 = 0
	var osisScore = 0
	var pramukaScore = 0
	var akademikScore = 0
	var tkaScore = 0

	// We calculate based on ALL docs for the dashboard, but prefer verified values
	// Group non-academic docs to follow deduplication rules (highest score per group)
	nonAcademicGroups := make(map[string]float64)

	for _, ad := range allDocs {
		section := strings.ToLower(strings.TrimSpace(ad.Section))
		name := strings.ToLower(strings.TrimSpace(ad.ItemName))
		jenis := strings.ToLower(strings.TrimSpace(ad.JenisPrestasi))

		isTkaDoc := section == "tka" || strings.Contains(name, "tka") || strings.Contains(jenis, "tka")
		isAcademicDoc := section == "olimpiade" || strings.Contains(jenis, "olimpiade")
		isOsisDoc := isOsisItem(ad.ItemName, ad.JenisPrestasi)
		isPramukaDoc := isPramukaItem(ad.ItemName, ad.JenisPrestasi)
		isNonAcademicDoc := (section == "olahraga_seni" && !isOsisDoc && !isPramukaDoc) || strings.Contains(jenis, "non")

		// Skip items if their section is not selected
		if isAcademicDoc && !peserta.AcademicSelected {
			continue
		}
		if isNonAcademicDoc && !peserta.NonAcademicSelected {
			continue
		}

		// Determine score for this item
		var itemScore float64 = 0
		if ad.SekolahSelectedValue != nil && *ad.SekolahSelectedValue > 0 {
			itemScore = *ad.SekolahSelectedValue
		} else if ad.Nilai > 0 {
			itemScore = ad.Nilai
		} else {
			// If no score set yet, use JUKNIS estimate
			item := models.PrestasiItem{
				Nama:             ad.ItemName,
				JenisPrestasi:    ad.JenisPrestasi,
				TingkatPrestasi:  ad.TingkatPrestasi,
				JenisJuara:       ad.JenisJuara,
				KategoriPrestasi: ad.KategoriPrestasi,
				KategoriTKA:      ad.KategoriTKA,
			}
			itemScore = float64(calculatePrestasiItemScore(s.achievementService, item))
		}

		if isTkaDoc {
			// TKA score only counts if verified or if we want to show estimate
			// JUKNIS: TKA usually requires verification, but for dashboard we show it if categorized
			if itemScore > float64(tkaScore) {
				tkaScore = int(itemScore)
			}
		} else if isOsisDoc {
			if int(itemScore) > osisScore {
				osisScore = int(itemScore)
			}
		} else if isPramukaDoc {
			if int(itemScore) > pramukaScore {
				pramukaScore = int(itemScore)
			}
		} else if isAcademicDoc {
			if int(itemScore) > akademikScore {
				akademikScore = int(itemScore)
			}
		} else if isNonAcademicDoc {
			key := ad.GroupKey
			if key == "" {
				key = ad.ClientID
			}
			if itemScore > nonAcademicGroups[key] {
				nonAcademicGroups[key] = itemScore
			}
		}
	}

	// Accumulate pure non-academic scores from groups
	for _, score := range nonAcademicGroups {
		pureNonAkademik += score
	}

	// Academic score: prefer rapor if selected, otherwise use best academic doc score calculated above
	if peserta.AcademicSelected {
		if peserta.NilaiRaporAvg > 0 {
			if s.achievementService != nil {
				score, _, _ := s.achievementService.CalculateScore(&models.Peserta{NilaiRaporAvg: peserta.NilaiRaporAvg})
				akademikScore = score
			}
		}
	} else {
		akademikScore = 0
		peserta.NilaiRaporAvg = 0
		peserta.RaporBand = ""
	}

	// Calculate weighted total per JUKNIS
	peserta.SkorAkademik = akademikScore
	peserta.SkorNonAkademik = int(pureNonAkademik)
	peserta.SkorTKA = tkaScore
	peserta.SkorOSIS = osisScore
	peserta.SkorPramuka = pramukaScore
	peserta.TotalSkorPrestasi = float64(akademikScore) + pureNonAkademik + float64(osisScore) + float64(pramukaScore) + float64(tkaScore)

	// Ensure complete_prestasi is set correctly
	if peserta.CompletePrestasi == 0 {
		if peserta.AcademicSelected || peserta.NonAcademicSelected || len(allDocs) > 0 || peserta.NilaiRaporAvg > 0 {
			peserta.CompletePrestasi = 1
		}
	}

	if err := s.pesertaRepo.UpdatePrestasi(ctx, userID, peserta); err != nil {
		return err
	}

	ws.GetHub().Broadcast("PRESTASI_RECALCULATED", map[string]interface{}{"idps": userID})
	return nil
}

func (s *pesertaServiceImpl) UpdateGranularStatus(ctx context.Context, userID int, category, status, reason string) error {
	category = strings.ToLower(strings.TrimSpace(category))
	switch category {
	case "data_diri", "data diri", "biodata":
		category = "biodata"
	case "orang_tua", "orang tua", "perwalian":
		category = "orang_tua"
	case "alamat":
		// already normalized
	default:
		return fmt.Errorf("kategori tidak valid: %s", category)
	}

	status = strings.ToUpper(strings.TrimSpace(status))
	switch status {
	case "VERIFIED", "TERVERIFIKASI", "APPROVED", "DITERIMA":
		status = "VERIFIED"
	case "REJECTED", "DITOLAK", "REVISI":
		status = "REJECTED"
	default:
		return fmt.Errorf("status tidak valid: %s", status)
	}

	reason = strings.TrimSpace(reason)

	if status == "REJECTED" {
		if reason == "" {
			return fmt.Errorf("alasan penolakan wajib diisi")
		}
	} else {
		reason = ""
	}

	if err := s.pesertaRepo.UpdateGranularStatus(ctx, userID, category, status, reason); err != nil {
		return err
	}

	// Broadcast update to trigger UI refresh on User dashboard
	ws.GetHub().Broadcast("VERIFICATION_UPDATED", map[string]interface{}{
		"idps":     userID,
		"category": category,
		"status":   status,
		"reason":   reason,
	})

	return nil
}

// End of file trigger
func int32PtrToIntPtr(p *int32) *int {
	if p == nil {
		return nil
	}
	v := int(*p)
	return &v
}
