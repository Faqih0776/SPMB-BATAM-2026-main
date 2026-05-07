package repository

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
	"gorm.io/gorm"
)

type GoogleSheetsSyncRepository interface {
	ListOverviewMetrics(ctx context.Context) ([]GoogleSheetsOverviewMetricRow, error)
	ListAccountVerificationSummary(ctx context.Context) ([]GoogleSheetsAccountVerificationSummaryRow, error)
	ListParticipantStatusSummary(ctx context.Context) ([]GoogleSheetsParticipantStatusSummaryRow, error)
	ListCapacityByKecamatan(ctx context.Context) ([]GoogleSheetsCapacityByKecamatanRow, error)
	ListUsers(ctx context.Context) ([]GoogleSheetsUserRow, error)
	ListParticipants(ctx context.Context) ([]GoogleSheetsParticipantRow, error)
	ListSchools(ctx context.Context) ([]GoogleSheetsSchoolRow, error)
	ListSchoolZones(ctx context.Context) ([]GoogleSheetsSchoolZoneRow, error)
	ListSchoolQuotas(ctx context.Context) ([]GoogleSheetsSchoolQuotaRow, error)
	ListPaths(ctx context.Context) ([]GoogleSheetsPathRow, error)
	ListVillages(ctx context.Context) ([]GoogleSheetsVillageRow, error)
	ListComplaints(ctx context.Context) ([]GoogleSheetsComplaintRow, error)
}

type googleSheetsSyncRepository struct {
	db *gorm.DB
}

type GoogleSheetsUserRow struct {
	ID                        int
	NIK                       string
	Email                     string
	Phone                     string
	Jenjang                   string
	Active                    int
	AccountVerificationStatus string
	AccountVerificationReason string
	IDJalur                   *int
	NamaJalur                 string
	IDSekolah                 *int
	NamaSekolah               string
	LastLogin                 *time.Time
	CreatedAt                 time.Time
	UpdatedAt                 time.Time
}

type GoogleSheetsOverviewMetricRow struct {
	Metric   string
	Value    string
	Category string
}

type GoogleSheetsAccountVerificationSummaryRow struct {
	Status string
	Total  int
}

type GoogleSheetsParticipantStatusSummaryRow struct {
	StatusBerkas string
	Total        int
}

type GoogleSheetsCapacityByKecamatanRow struct {
	Jenjang       string
	Kecamatan     string
	SchoolCount   int
	TotalCapacity int
}

type GoogleSheetsParticipantRow struct {
	IDPS              int
	NoPendaftaran     string
	NIK               string
	NamaLengkap       string
	Jenjang           string
	StatusBerkas      string
	SelfKonfirmation  int
	CompleteDataDiri  int
	CompletePerwalian int
	CompleteBerkas    int
	IDJalur           *int
	NamaJalur         string
	IDKelurahan       *int
	NamaKelurahan     string
	NamaKecamatan     string
	IDSekolah1        *int
	NamaSekolah1      string
	IDSekolah2        *int
	NamaSekolah2      string
	IDSekolah3        *int
	NamaSekolah3      string
	CreatedAt         time.Time
	UpdatedAt         time.Time
}

type GoogleSheetsSchoolRow struct {
	ID               int
	NPSN             string
	NamaSekolah      string
	Jenjang          string
	Alamat           string
	Status           int
	IDKelurahan      *int
	NamaKelurahan    string
	NamaKecamatan    string
	TotalQuota       int
	QuotaZonasi      int
	QuotaAfirmasi    int
	QuotaPerpindahan int
	QuotaPrestasi    int
	Irisan           string
	IrisanKelurahan  string
	CreatedAt        time.Time
	UpdatedAt        time.Time
}

type GoogleSheetsSchoolZoneRow struct {
	IDSekolah     int
	NPSN          string
	NamaSekolah   string
	Jenjang       string
	IDKelurahan   int
	NamaKelurahan string
	NamaKecamatan string
}

type GoogleSheetsSchoolQuotaRow struct {
	IDSekolah   int
	NamaSekolah string
	Jenjang     string
	IDJalur     int
	NamaJalur   string
	Kuota       int
	Terisi      int
	Sisa        int
}

type GoogleSheetsPathRow struct {
	IDJalur           int
	NamaJalur         string
	Jenjang           string
	Kuota             int
	Status            int
	TanggalBuka       time.Time
	TanggalTutup      time.Time
	TanggalPengumuman time.Time
	Deskripsi         string
}

type GoogleSheetsVillageRow struct {
	IDKelurahan   int
	NamaKelurahan string
	IDKecamatan   int
	NamaKecamatan string
}

type GoogleSheetsComplaintRow struct {
	ID        int
	NIK       string
	Nama      string
	Email     string
	NoHP      string
	Status    int
	Balasan   string
	AdminID   *int
	AdminName string
	CreatedAt time.Time
}

func NewGoogleSheetsSyncRepository(db *gorm.DB) GoogleSheetsSyncRepository {
	return &googleSheetsSyncRepository{db: db}
}

func (r *googleSheetsSyncRepository) hasUserColumn(name string) bool {
	return r.db.Migrator().HasColumn(&models.User{}, name)
}

func (r *googleSheetsSyncRepository) hasPesertaColumn(name string) bool {
	return r.db.Migrator().HasColumn(&models.Peserta{}, name)
}

func (r *googleSheetsSyncRepository) accountVerificationStatusExpr(alias string) string {
	if r.hasUserColumn("account_verification_status") {
		return fmt.Sprintf("COALESCE(NULLIF(%s.account_verification_status, ''), CASE WHEN COALESCE(%s.otp_verified, 0) = 1 THEN 'verified' ELSE 'pending' END)", alias, alias)
	}
	return fmt.Sprintf("CASE WHEN COALESCE(%s.otp_verified, 0) = 1 THEN 'verified' ELSE 'pending' END", alias)
}

func (r *googleSheetsSyncRepository) accountVerificationReasonExpr(alias string) string {
	if r.hasUserColumn("account_verification_reason") {
		return fmt.Sprintf("COALESCE(%s.account_verification_reason, '')", alias)
	}
	return "''"
}

func (r *googleSheetsSyncRepository) ListOverviewMetrics(ctx context.Context) ([]GoogleSheetsOverviewMetricRow, error) {
	rows := []GoogleSheetsOverviewMetricRow{}

	appendMetric := func(metric, value, category string) {
		rows = append(rows, GoogleSheetsOverviewMetricRow{
			Metric:   metric,
			Value:    value,
			Category: category,
		})
	}

	var totalUsers int64
	if err := r.db.WithContext(ctx).Table("auth_users").Count(&totalUsers).Error; err != nil {
		return nil, fmt.Errorf("failed to count auth users: %w", err)
	}
	appendMetric("total_users", fmt.Sprintf("%d", totalUsers), "accounts")

	var totalParticipants int64
	if err := r.db.WithContext(ctx).Table("ps_spmb").Count(&totalParticipants).Error; err != nil {
		return nil, fmt.Errorf("failed to count participants: %w", err)
	}
	appendMetric("total_participants", fmt.Sprintf("%d", totalParticipants), "participants")

	statusExpr := r.accountVerificationStatusExpr("auth_users")
	var pendingAccounts int64
	if err := r.db.WithContext(ctx).Table("auth_users").Where(statusExpr+" = ?", "pending").Count(&pendingAccounts).Error; err != nil {
		return nil, fmt.Errorf("failed to count pending account verifications: %w", err)
	}
	appendMetric("pending_account_verification", fmt.Sprintf("%d", pendingAccounts), "accounts")

	var verifiedAccounts int64
	if err := r.db.WithContext(ctx).Table("auth_users").Where(statusExpr+" = ?", "verified").Count(&verifiedAccounts).Error; err != nil {
		return nil, fmt.Errorf("failed to count verified account verifications: %w", err)
	}
	appendMetric("verified_account_verification", fmt.Sprintf("%d", verifiedAccounts), "accounts")

	var rejectedAccounts int64
	if err := r.db.WithContext(ctx).Table("auth_users").Where(statusExpr+" = ?", "rejected").Count(&rejectedAccounts).Error; err != nil {
		return nil, fmt.Errorf("failed to count rejected account verifications: %w", err)
	}
	appendMetric("rejected_account_verification", fmt.Sprintf("%d", rejectedAccounts), "accounts")

	var totalSchools int64
	if err := r.db.WithContext(ctx).Table("ms_sekolah").Where("status = 1").Count(&totalSchools).Error; err != nil {
		return nil, fmt.Errorf("failed to count active schools: %w", err)
	}
	appendMetric("active_schools", fmt.Sprintf("%d", totalSchools), "schools")

	var totalCapacity int64
	if err := r.db.WithContext(ctx).Table("ms_sekolah").Select("COALESCE(SUM(total_quota),0)").Where("status = 1").Scan(&totalCapacity).Error; err != nil {
		return nil, fmt.Errorf("failed to sum school capacity: %w", err)
	}
	appendMetric("active_school_capacity", fmt.Sprintf("%d", totalCapacity), "schools")

	var complaints int64
	if err := r.db.WithContext(ctx).Table("pengaduan").Count(&complaints).Error; err != nil {
		return nil, fmt.Errorf("failed to count complaints: %w", err)
	}
	appendMetric("total_complaints", fmt.Sprintf("%d", complaints), "complaints")

	return rows, nil
}

func (r *googleSheetsSyncRepository) ListAccountVerificationSummary(ctx context.Context) ([]GoogleSheetsAccountVerificationSummaryRow, error) {
	var rows []GoogleSheetsAccountVerificationSummaryRow
	err := r.db.WithContext(ctx).Raw(fmt.Sprintf(`
		SELECT
			%s AS status,
			COUNT(*) AS total
		FROM auth_users
		GROUP BY %s
		ORDER BY status ASC
	`, r.accountVerificationStatusExpr("auth_users"), r.accountVerificationStatusExpr("auth_users"))).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list account verification summary: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListParticipantStatusSummary(ctx context.Context) ([]GoogleSheetsParticipantStatusSummaryRow, error) {
	var rows []GoogleSheetsParticipantStatusSummaryRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			COALESCE(NULLIF(status_berkas, ''), 'BELUM_VERIFIKASI') AS status_berkas,
			COUNT(*) AS total
		FROM ps_spmb
		GROUP BY COALESCE(NULLIF(status_berkas, ''), 'BELUM_VERIFIKASI')
		ORDER BY total DESC, status_berkas ASC
	`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list participant status summary: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListCapacityByKecamatan(ctx context.Context) ([]GoogleSheetsCapacityByKecamatanRow, error) {
	var rows []GoogleSheetsCapacityByKecamatanRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			s.jenjang,
			COALESCE(k.nama_kecamatan, 'Tanpa Kecamatan') AS kecamatan,
			COUNT(*) AS school_count,
			COALESCE(SUM(s.total_quota), 0) AS total_capacity
		FROM ms_sekolah s
		LEFT JOIN ms_kelurahan k ON k.idkelurahan = s.idkelurahan
		WHERE s.status = 1
		GROUP BY s.jenjang, COALESCE(k.nama_kecamatan, 'Tanpa Kecamatan')
		ORDER BY s.jenjang ASC, total_capacity DESC, kecamatan ASC
	`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list capacity by kecamatan: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListUsers(ctx context.Context) ([]GoogleSheetsUserRow, error) {
	var rows []GoogleSheetsUserRow
	err := r.db.WithContext(ctx).Raw(fmt.Sprintf(`
		SELECT
			u.id,
			u.nik,
			COALESCE(u.email, '') AS email,
			COALESCE(u.phone, '') AS phone,
			u.jenjang,
			u.active,
			%s AS account_verification_status,
			%s AS account_verification_reason,
			u.idjalur,
			COALESCE(j.nama_jalur, '') AS nama_jalur,
			u.idsekolah,
			COALESCE(s.nama_sekolah, '') AS nama_sekolah,
			u.last_login,
			u.created_at,
			u.updated_at
		FROM auth_users u
		LEFT JOIN ms_jalurspmb j ON j.idjalur = u.idjalur
		LEFT JOIN ms_sekolah s ON s.id = u.idsekolah
		ORDER BY u.id ASC
	`, r.accountVerificationStatusExpr("u"), r.accountVerificationReasonExpr("u"))).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list users for sheets sync: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListParticipants(ctx context.Context) ([]GoogleSheetsParticipantRow, error) {
	var rows []GoogleSheetsParticipantRow

	idSekolah3Expr := "NULL AS idsekolah3"
	namaSekolah3Expr := "'' AS nama_sekolah3"
	joinSekolah3 := ""
	if r.hasPesertaColumn("idsekolah3") {
		idSekolah3Expr = "p.idsekolah3"
		namaSekolah3Expr = "COALESCE(s3.nama_sekolah, '') AS nama_sekolah3"
		joinSekolah3 = "LEFT JOIN ms_sekolah s3 ON s3.id = p.idsekolah3"
	}

	err := r.db.WithContext(ctx).Raw(fmt.Sprintf(`
		SELECT
			p.idps,
			COALESCE(p.no_pendaftaran, '') AS no_pendaftaran,
			p.nik,
			p.nama_lengkap,
			COALESCE(au.jenjang, '') AS jenjang,
			COALESCE(p.status_berkas, '') AS status_berkas,
			p.self_konfirmation,
			p.complete_datadiri,
			p.complete_perwalian,
			p.complete_berkas,
			p.idjalur,
			COALESCE(j.nama_jalur, '') AS nama_jalur,
			p.idkelurahan,
			COALESCE(k.namekelurahan, '') AS nama_kelurahan,
			COALESCE(k.nama_kecamatan, '') AS nama_kecamatan,
			p.idsekolah1,
			COALESCE(s1.nama_sekolah, '') AS nama_sekolah1,
			p.idsekolah2,
			COALESCE(s2.nama_sekolah, '') AS nama_sekolah2,
			%s,
			%s,
			p.created_at,
			p.updated_at
		FROM ps_spmb p
		LEFT JOIN auth_users au ON au.id = p.idps
		LEFT JOIN ms_jalurspmb j ON j.idjalur = p.idjalur
		LEFT JOIN ms_kelurahan k ON k.idkelurahan = p.idkelurahan
		LEFT JOIN ms_sekolah s1 ON s1.id = p.idsekolah1
		LEFT JOIN ms_sekolah s2 ON s2.id = p.idsekolah2
		%s
		ORDER BY p.idps ASC
	`, idSekolah3Expr, namaSekolah3Expr, joinSekolah3)).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list participants for sheets sync: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListSchools(ctx context.Context) ([]GoogleSheetsSchoolRow, error) {
	var rows []GoogleSheetsSchoolRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			s.id,
			s.npsn,
			s.nama_sekolah,
			s.jenjang,
			COALESCE(s.alamat, '') AS alamat,
			s.status,
			s.idkelurahan,
			COALESCE(k.namekelurahan, '') AS nama_kelurahan,
			COALESCE(k.nama_kecamatan, '') AS nama_kecamatan,
			s.total_quota,
			s.quota_zonasi,
			s.quota_afirmasi,
			s.quota_perpindahan,
			s.quota_prestasi,
			COALESCE(s.irisan, '') AS irisan,
			s.created_at,
			s.updated_at
		FROM ms_sekolah s
		LEFT JOIN ms_kelurahan k ON k.idkelurahan = s.idkelurahan
		ORDER BY s.id ASC
	`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list schools for sheets sync: %w", err)
	}

	zones, err := r.ListSchoolZones(ctx)
	if err != nil {
		return nil, err
	}

	zoneMap := make(map[int][]string)
	for _, zone := range zones {
		zoneMap[zone.IDSekolah] = append(zoneMap[zone.IDSekolah], zone.NamaKelurahan)
	}

	for i := range rows {
		names := zoneMap[rows[i].ID]
		sort.Strings(names)
		rows[i].IrisanKelurahan = strings.Join(names, " | ")
	}

	return rows, nil
}

func (r *googleSheetsSyncRepository) ListSchoolZones(ctx context.Context) ([]GoogleSheetsSchoolZoneRow, error) {
	var rows []GoogleSheetsSchoolZoneRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			s.id AS id_sekolah,
			s.npsn,
			s.nama_sekolah,
			s.jenjang,
			k.idkelurahan AS id_kelurahan,
			k.namekelurahan AS nama_kelurahan,
			COALESCE(k.nama_kecamatan, '') AS nama_kecamatan
		FROM ms_sekolah s
		INNER JOIN ms_kelurahan k ON FIND_IN_SET(k.idkelurahan, COALESCE(s.irisan, '')) <> 0
		ORDER BY s.id ASC, k.namekelurahan ASC
	`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list school zones for sheets sync: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListSchoolQuotas(ctx context.Context) ([]GoogleSheetsSchoolQuotaRow, error) {
	var rows []GoogleSheetsSchoolQuotaRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			q.idsekolah,
			COALESCE(s.nama_sekolah, '') AS nama_sekolah,
			COALESCE(s.jenjang, '') AS jenjang,
			q.idjalur,
			COALESCE(j.nama_jalur, '') AS nama_jalur,
			q.kuota,
			q.terisi,
			(q.kuota - q.terisi) AS sisa
		FROM ms_sekolah_kuota q
		LEFT JOIN ms_sekolah s ON s.id = q.idsekolah
		LEFT JOIN ms_jalurspmb j ON j.idjalur = q.idjalur
		ORDER BY q.idsekolah ASC, q.idjalur ASC
	`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list school quotas for sheets sync: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListPaths(ctx context.Context) ([]GoogleSheetsPathRow, error) {
	var rows []GoogleSheetsPathRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			idjalur,
			nama_jalur,
			jenjang,
			kuota,
			status,
			tanggal_buka,
			tanggal_tutup,
			tanggal_pengumuman,
			COALESCE(deskripsi, '') AS deskripsi
		FROM ms_jalurspmb
		ORDER BY jenjang ASC, idjalur ASC
	`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list paths for sheets sync: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListVillages(ctx context.Context) ([]GoogleSheetsVillageRow, error) {
	var rows []GoogleSheetsVillageRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			idkelurahan,
			namekelurahan AS nama_kelurahan,
			idkecamatan,
			COALESCE(nama_kecamatan, '') AS nama_kecamatan
		FROM ms_kelurahan
		ORDER BY namekelurahan ASC
	`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list villages for sheets sync: %w", err)
	}
	return rows, nil
}

func (r *googleSheetsSyncRepository) ListComplaints(ctx context.Context) ([]GoogleSheetsComplaintRow, error) {
	var rows []GoogleSheetsComplaintRow
	err := r.db.WithContext(ctx).Raw(`
		SELECT
			p.id,
			p.nik,
			p.nama,
			COALESCE(p.email, '') AS email,
			p.no_hp,
			p.status,
			COALESCE(p.balasan, '') AS balasan,
			p.admin_id,
			COALESCE(a.full_name, '') AS admin_name,
			p.created_at
		FROM pengaduan p
		LEFT JOIN admin_users a ON a.id = p.admin_id
		ORDER BY p.id ASC
	`).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("failed to list complaints for sheets sync: %w", err)
	}
	return rows, nil
}
