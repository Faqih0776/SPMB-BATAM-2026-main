package service

import (
	"context"
	"fmt"
	"log"
	"strconv"
	"strings"
	"time"

	"github.com/spmb/backend/internal/config"
	"github.com/spmb/backend/internal/repository"
	"github.com/spmb/backend/pkg/googlesheets"
)

type GoogleSheetsSyncRequest struct {
	Datasets []string
}

type GoogleSheetsDatasetReport struct {
	Dataset  string `json:"dataset"`
	Sheet    string `json:"sheet"`
	Rows     int    `json:"rows"`
	Inserted int    `json:"inserted"`
	Updated  int    `json:"updated"`
}

type GoogleSheetsSyncReport struct {
	SpreadsheetID string                      `json:"spreadsheet_id"`
	StartedAt     time.Time                   `json:"started_at"`
	CompletedAt   time.Time                   `json:"completed_at"`
	Reports       []GoogleSheetsDatasetReport `json:"reports"`
}

type GoogleSheetsSyncService interface {
	Sync(ctx context.Context, req GoogleSheetsSyncRequest) (*GoogleSheetsSyncReport, error)
	DefaultDatasets() []string
}

type googleSheetsSyncService struct {
	cfg    *config.GoogleSheetsSyncConfig
	repo   repository.GoogleSheetsSyncRepository
	writer *googlesheets.Client
}

type googleSheetsRecord struct {
	SyncKey string
	Values  []string
}

type googleSheetsDataset struct {
	Name    string
	Sheet   string
	Headers []string
	Fetch   func(context.Context) ([]googleSheetsRecord, error)
}

func NewGoogleSheetsSyncService(cfg *config.GoogleSheetsSyncConfig, repo repository.GoogleSheetsSyncRepository, writer *googlesheets.Client) GoogleSheetsSyncService {
	return &googleSheetsSyncService{
		cfg:    cfg,
		repo:   repo,
		writer: writer,
	}
}

func (s *googleSheetsSyncService) DefaultDatasets() []string {
	return append([]string(nil), s.cfg.Datasets...)
}

func (s *googleSheetsSyncService) Sync(ctx context.Context, req GoogleSheetsSyncRequest) (*GoogleSheetsSyncReport, error) {
	datasets := req.Datasets
	if len(datasets) == 0 {
		datasets = s.cfg.Datasets
	}

	datasetMap := s.datasets()
	ordered := make([]googleSheetsDataset, 0, len(datasets))
	seen := make(map[string]struct{}, len(datasets))
	for _, name := range datasets {
		name = strings.ToLower(strings.TrimSpace(name))
		if name == "" {
			continue
		}
		if _, exists := seen[name]; exists {
			continue
		}
		dataset, ok := datasetMap[name]
		if !ok {
			return nil, fmt.Errorf("unknown google sheets dataset: %s", name)
		}
		seen[name] = struct{}{}
		ordered = append(ordered, dataset)
	}

	report := &GoogleSheetsSyncReport{
		SpreadsheetID: s.writer.SpreadsheetID(),
		StartedAt:     time.Now(),
	}

	for _, dataset := range ordered {
		rows, err := dataset.Fetch(ctx)
		if err != nil {
			return nil, fmt.Errorf("failed to build dataset %s: %w", dataset.Name, err)
		}

		values := make([][]interface{}, 0, len(rows))
		for _, row := range rows {
			record := make([]interface{}, 0, 1+len(row.Values))
			record = append(record, row.SyncKey)
			for _, value := range row.Values {
				record = append(record, value)
			}
			values = append(values, record)
		}

		upsert, err := s.writer.UpsertRows(ctx, dataset.Sheet, dataset.Headers, values)
		if err != nil {
			return nil, fmt.Errorf("failed to sync dataset %s to sheet %s: %w", dataset.Name, dataset.Sheet, err)
		}

		report.Reports = append(report.Reports, GoogleSheetsDatasetReport{
			Dataset:  dataset.Name,
			Sheet:    dataset.Sheet,
			Rows:     len(rows),
			Inserted: upsert.Inserted,
			Updated:  upsert.Updated,
		})
		log.Printf("google sheets sync dataset=%s sheet=%s rows=%d inserted=%d updated=%d", dataset.Name, dataset.Sheet, len(rows), upsert.Inserted, upsert.Updated)
	}

	report.CompletedAt = time.Now()
	return report, nil
}

func (s *googleSheetsSyncService) datasets() map[string]googleSheetsDataset {
	return map[string]googleSheetsDataset{
		"overview": {
			Name:    "overview",
			Sheet:   s.writer.SheetTitle("00 - Ringkasan Utama"),
			Headers: []string{"sync_key", "bagian", "indikator", "nilai", "kategori", "catatan"},
			Fetch:   s.fetchOverview,
		},
		"account_verification_summary": {
			Name:    "account_verification_summary",
			Sheet:   s.writer.SheetTitle("01 - Verifikasi Akun"),
			Headers: []string{"sync_key", "status_verifikasi", "total"},
			Fetch:   s.fetchAccountVerificationSummary,
		},
		"participant_status_summary": {
			Name:    "participant_status_summary",
			Sheet:   s.writer.SheetTitle("02 - Status Peserta"),
			Headers: []string{"sync_key", "status_berkas", "total"},
			Fetch:   s.fetchParticipantStatusSummary,
		},
		"capacity_by_kecamatan": {
			Name:    "capacity_by_kecamatan",
			Sheet:   s.writer.SheetTitle("03 - Kapasitas per Kecamatan"),
			Headers: []string{"sync_key", "jenjang", "kecamatan", "jumlah_sekolah", "total_daya_tampung"},
			Fetch:   s.fetchCapacityByKecamatan,
		},
		"users": {
			Name:    "users",
			Sheet:   s.writer.SheetTitle("Pengguna"),
			Headers: []string{"sync_key", "id", "nik", "email", "telepon", "jenjang", "aktif", "status_verifikasi_akun", "alasan_verifikasi", "id_jalur", "nama_jalur", "id_sekolah", "nama_sekolah", "login_terakhir", "dibuat_pada", "diubah_pada"},
			Fetch:   s.fetchUsers,
		},
		"participants": {
			Name:    "participants",
			Sheet:   s.writer.SheetTitle("Peserta"),
			Headers: []string{"sync_key", "id_peserta", "nomor_pendaftaran", "nik", "nama_lengkap", "jenjang", "status_berkas", "sudah_konfirmasi", "lengkap_data_diri", "lengkap_perwalian", "lengkap_berkas", "id_jalur", "nama_jalur", "id_kelurahan", "nama_kelurahan", "nama_kecamatan", "id_sekolah_1", "nama_sekolah_1", "id_sekolah_2", "nama_sekolah_2", "id_sekolah_3", "nama_sekolah_3", "dibuat_pada", "diubah_pada"},
			Fetch:   s.fetchParticipants,
		},
		"schools": {
			Name:    "schools",
			Sheet:   s.writer.SheetTitle("Sekolah"),
			Headers: []string{"sync_key", "id", "npsn", "nama_sekolah", "jenjang", "alamat", "status", "id_kelurahan", "nama_kelurahan", "nama_kecamatan", "total_daya_tampung", "kuota_zonasi_domisili", "kuota_afirmasi", "kuota_perpindahan", "kuota_prestasi", "irisan_raw", "daftar_irisan_kelurahan", "dibuat_pada", "diubah_pada"},
			Fetch:   s.fetchSchools,
		},
		"school_zones": {
			Name:    "school_zones",
			Sheet:   s.writer.SheetTitle("Cakupan Sekolah"),
			Headers: []string{"sync_key", "id_sekolah", "npsn", "nama_sekolah", "jenjang", "id_kelurahan", "nama_kelurahan", "nama_kecamatan"},
			Fetch:   s.fetchSchoolZones,
		},
		"school_quotas": {
			Name:    "school_quotas",
			Sheet:   s.writer.SheetTitle("Kuota Sekolah"),
			Headers: []string{"sync_key", "id_sekolah", "nama_sekolah", "jenjang", "id_jalur", "nama_jalur", "kuota", "terisi", "sisa", "status_kuota"},
			Fetch:   s.fetchSchoolQuotas,
		},
		"paths": {
			Name:    "paths",
			Sheet:   s.writer.SheetTitle("Jalur"),
			Headers: []string{"sync_key", "id_jalur", "nama_jalur", "jenjang", "status_kode", "status_label", "kuota", "tanggal_buka", "tanggal_tutup", "tanggal_pengumuman", "deskripsi"},
			Fetch:   s.fetchPaths,
		},
		"villages": {
			Name:    "villages",
			Sheet:   s.writer.SheetTitle("Kelurahan"),
			Headers: []string{"sync_key", "id_kelurahan", "nama_kelurahan", "id_kecamatan", "nama_kecamatan"},
			Fetch:   s.fetchVillages,
		},
		"complaints": {
			Name:    "complaints",
			Sheet:   s.writer.SheetTitle("Pengaduan"),
			Headers: []string{"sync_key", "id", "nik", "nama", "email", "no_hp", "status", "balasan", "admin_id", "nama_admin", "dibuat_pada"},
			Fetch:   s.fetchComplaints,
		},
	}
}

func (s *googleSheetsSyncService) fetchOverview(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListOverviewMetrics(ctx)
	if err != nil {
		return nil, err
	}
	accountSummary, err := s.repo.ListAccountVerificationSummary(ctx)
	if err != nil {
		return nil, err
	}
	participantSummary, err := s.repo.ListParticipantStatusSummary(ctx)
	if err != nil {
		return nil, err
	}
	capacityRows, err := s.repo.ListCapacityByKecamatan(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows)+len(accountSummary)+len(participantSummary)+len(capacityRows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("overview:%s", row.Metric),
			Values: []string{
				translateOverviewSection(row.Category),
				translateOverviewMetric(row.Metric),
				row.Value,
				translateOverviewCategory(row.Category),
				overviewMetricNote(row.Metric),
			},
		})
	}
	for _, row := range accountSummary {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("overview:verifikasi_akun:%s", strings.ToLower(strings.TrimSpace(row.Status))),
			Values: []string{
				"Verifikasi Akun",
				"Status akun: " + translateVerificationStatus(row.Status),
				strconv.Itoa(row.Total),
				"Akun",
				"Rekap verifikasi akun internal.",
			},
		})
	}
	for _, row := range participantSummary {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("overview:status_peserta:%s", strings.ToLower(strings.TrimSpace(row.StatusBerkas))),
			Values: []string{
				"Status Peserta",
				"Status berkas: " + translateParticipantStatus(row.StatusBerkas),
				strconv.Itoa(row.Total),
				"Peserta",
				"Rekap status verifikasi berkas peserta.",
			},
		})
	}
	for _, row := range capacityRows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("overview:kapasitas:%s:%s", strings.ToLower(strings.TrimSpace(row.Jenjang)), strings.ToLower(strings.TrimSpace(row.Kecamatan))),
			Values: []string{
				"Kapasitas Kecamatan",
				fmt.Sprintf("%s - %s", strings.ToUpper(strings.TrimSpace(row.Jenjang)), row.Kecamatan),
				strconv.Itoa(row.TotalCapacity),
				"Daya Tampung",
				fmt.Sprintf("%d sekolah aktif", row.SchoolCount),
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchAccountVerificationSummary(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListAccountVerificationSummary(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("account_verification_summary:%s", strings.ToLower(strings.TrimSpace(row.Status))),
			Values: []string{
				translateVerificationStatus(row.Status),
				strconv.Itoa(row.Total),
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchParticipantStatusSummary(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListParticipantStatusSummary(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("participant_status_summary:%s", strings.ToLower(strings.TrimSpace(row.StatusBerkas))),
			Values: []string{
				translateParticipantStatus(row.StatusBerkas),
				strconv.Itoa(row.Total),
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchCapacityByKecamatan(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListCapacityByKecamatan(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("capacity_by_kecamatan:%s:%s", strings.ToLower(strings.TrimSpace(row.Jenjang)), strings.ToLower(strings.TrimSpace(row.Kecamatan))),
			Values: []string{
				row.Jenjang,
				row.Kecamatan,
				strconv.Itoa(row.SchoolCount),
				strconv.Itoa(row.TotalCapacity),
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchUsers(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListUsers(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("users:%d", row.ID),
			Values: []string{
				strconv.Itoa(row.ID),
				row.NIK,
				row.Email,
				row.Phone,
				row.Jenjang,
				yesNoLabel(row.Active == 1),
				translateVerificationStatus(row.AccountVerificationStatus),
				row.AccountVerificationReason,
				intPointerString(row.IDJalur),
				row.NamaJalur,
				intPointerString(row.IDSekolah),
				row.NamaSekolah,
				timePointerString(row.LastLogin),
				timeString(row.CreatedAt),
				timeString(row.UpdatedAt),
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchParticipants(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListParticipants(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("participants:%d", row.IDPS),
			Values: []string{
				strconv.Itoa(row.IDPS),
				row.NoPendaftaran,
				row.NIK,
				row.NamaLengkap,
				row.Jenjang,
				translateParticipantStatus(row.StatusBerkas),
				yesNoLabel(row.SelfKonfirmation == 1),
				yesNoLabel(row.CompleteDataDiri == 1),
				yesNoLabel(row.CompletePerwalian == 1),
				yesNoLabel(row.CompleteBerkas == 1),
				intPointerString(row.IDJalur),
				row.NamaJalur,
				intPointerString(row.IDKelurahan),
				row.NamaKelurahan,
				row.NamaKecamatan,
				intPointerString(row.IDSekolah1),
				row.NamaSekolah1,
				intPointerString(row.IDSekolah2),
				row.NamaSekolah2,
				intPointerString(row.IDSekolah3),
				row.NamaSekolah3,
				timeString(row.CreatedAt),
				timeString(row.UpdatedAt),
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchSchools(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListSchools(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("schools:%d", row.ID),
			Values: []string{
				strconv.Itoa(row.ID),
				row.NPSN,
				row.NamaSekolah,
				row.Jenjang,
				row.Alamat,
				translateSchoolStatus(row.Status),
				intPointerString(row.IDKelurahan),
				row.NamaKelurahan,
				row.NamaKecamatan,
				strconv.Itoa(row.TotalQuota),
				strconv.Itoa(row.QuotaZonasi),
				strconv.Itoa(row.QuotaAfirmasi),
				strconv.Itoa(row.QuotaPerpindahan),
				strconv.Itoa(row.QuotaPrestasi),
				row.Irisan,
				row.IrisanKelurahan,
				timeString(row.CreatedAt),
				timeString(row.UpdatedAt),
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchSchoolZones(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListSchoolZones(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("school_zones:%d:%d", row.IDSekolah, row.IDKelurahan),
			Values: []string{
				strconv.Itoa(row.IDSekolah),
				row.NPSN,
				row.NamaSekolah,
				row.Jenjang,
				strconv.Itoa(row.IDKelurahan),
				row.NamaKelurahan,
				row.NamaKecamatan,
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchSchoolQuotas(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListSchoolQuotas(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		status := "available"
		if row.Sisa <= 0 {
			status = "penuh"
		} else {
			status = "tersedia"
		}
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("school_quotas:%d:%d", row.IDSekolah, row.IDJalur),
			Values: []string{
				strconv.Itoa(row.IDSekolah),
				row.NamaSekolah,
				row.Jenjang,
				strconv.Itoa(row.IDJalur),
				row.NamaJalur,
				strconv.Itoa(row.Kuota),
				strconv.Itoa(row.Terisi),
				strconv.Itoa(row.Sisa),
				status,
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchPaths(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListPaths(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("paths:%d", row.IDJalur),
			Values: []string{
				strconv.Itoa(row.IDJalur),
				row.NamaJalur,
				row.Jenjang,
				strconv.Itoa(row.Status),
				translateActiveStatus(row.Status),
				strconv.Itoa(row.Kuota),
				timeString(row.TanggalBuka),
				timeString(row.TanggalTutup),
				timeString(row.TanggalPengumuman),
				row.Deskripsi,
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchVillages(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListVillages(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("villages:%d", row.IDKelurahan),
			Values: []string{
				strconv.Itoa(row.IDKelurahan),
				row.NamaKelurahan,
				strconv.Itoa(row.IDKecamatan),
				row.NamaKecamatan,
			},
		})
	}
	return records, nil
}

func (s *googleSheetsSyncService) fetchComplaints(ctx context.Context) ([]googleSheetsRecord, error) {
	rows, err := s.repo.ListComplaints(ctx)
	if err != nil {
		return nil, err
	}

	records := make([]googleSheetsRecord, 0, len(rows))
	for _, row := range rows {
		records = append(records, googleSheetsRecord{
			SyncKey: fmt.Sprintf("complaints:%d", row.ID),
			Values: []string{
				strconv.Itoa(row.ID),
				row.NIK,
				row.Nama,
				row.Email,
				row.NoHP,
				translateComplaintStatus(row.Status),
				row.Balasan,
				intPointerString(row.AdminID),
				row.AdminName,
				timeString(row.CreatedAt),
			},
		})
	}
	return records, nil
}

func intPointerString(value *int) string {
	if value == nil {
		return ""
	}
	return strconv.Itoa(*value)
}

func timePointerString(value *time.Time) string {
	if value == nil {
		return ""
	}
	return value.UTC().Format(time.RFC3339)
}

func timeString(value time.Time) string {
	if value.IsZero() {
		return ""
	}
	return value.UTC().Format(time.RFC3339)
}

func yesNoLabel(value bool) string {
	if value {
		return "Ya"
	}
	return "Tidak"
}

func translateVerificationStatus(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "verified":
		return "Terverifikasi"
	case "pending":
		return "Menunggu Verifikasi"
	case "rejected":
		return "Ditolak"
	case "needs_manual_review":
		return "Perlu Tinjauan Manual"
	default:
		if strings.TrimSpace(value) == "" {
			return "Belum Diatur"
		}
		return value
	}
}

func translateParticipantStatus(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "", "belum_verifikasi":
		return "Belum Verifikasi"
	case "pending":
		return "Menunggu Verifikasi"
	case "verified":
		return "Terverifikasi"
	case "rejected":
		return "Ditolak"
	case "lolos":
		return "Lolos"
	case "tidak_lolos":
		return "Tidak Lolos"
	default:
		return value
	}
}

func translateOverviewSection(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "accounts":
		return "Akun"
	case "participants":
		return "Peserta"
	case "schools":
		return "Sekolah"
	case "complaints":
		return "Pengaduan"
	default:
		return "Ringkasan"
	}
}

func translateOverviewCategory(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "accounts":
		return "Akun"
	case "participants":
		return "Peserta"
	case "schools":
		return "Sekolah"
	case "complaints":
		return "Layanan"
	default:
		return "Umum"
	}
}

func translateOverviewMetric(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "total_users":
		return "Total akun"
	case "total_participants":
		return "Total peserta"
	case "pending_account_verification":
		return "Akun menunggu verifikasi"
	case "verified_account_verification":
		return "Akun terverifikasi"
	case "rejected_account_verification":
		return "Akun ditolak"
	case "active_schools":
		return "Sekolah aktif"
	case "active_school_capacity":
		return "Total daya tampung aktif"
	case "total_complaints":
		return "Total pengaduan"
	default:
		return value
	}
}

func overviewMetricNote(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "pending_account_verification":
		return "Perlu ditindaklanjuti oleh admin."
	case "verified_account_verification":
		return "Akun yang sudah dapat mengakses sistem penuh."
	case "rejected_account_verification":
		return "Akun ditolak oleh verifikator."
	case "active_school_capacity":
		return "Akumulasi total kuota sekolah aktif."
	case "total_complaints":
		return "Semua aduan yang tercatat di sistem."
	default:
		return "Ringkasan data utama dari database sistem."
	}
}

func translateSchoolStatus(value int) string {
	if value == 1 {
		return "Aktif"
	}
	return "Nonaktif"
}

func translateActiveStatus(value int) string {
	if value == 1 {
		return "Aktif"
	}
	return "Nonaktif"
}

func translateComplaintStatus(value int) string {
	switch value {
	case 1:
		return "Baru"
	case 2:
		return "Diproses"
	case 3:
		return "Selesai"
	case 4:
		return "Ditolak"
	default:
		return strconv.Itoa(value)
	}
}
