package service

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/spmb/backend/internal/database"
	"github.com/spmb/backend/internal/models"
	"github.com/xuri/excelize/v2"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// AdminDinasService handles admin dinas operations
type AdminDinasService struct {
	db *gorm.DB
}

type DinasAdminFormRequest struct {
	Username  string `json:"username"`
	Email     string `json:"email"`
	Password  string `json:"password"`
	FullName  string `json:"full_name"`
	Role      string `json:"role"`
	SekolahID *int   `json:"sekolah_id,omitempty"`
	Phone     string `json:"phone"`
	IsActive  bool   `json:"is_active"`
}

// GetExport exports data in various formats for Dinas with optional filters
func (s *AdminDinasService) GetExport(ctx context.Context, dataType, jenjang, format string, sekolahID, jalurID int, status string, kecamatan string) ([]byte, error) {
	switch dataType {
	case "sekolah":
		return s.exportSekolah(ctx, jenjang, format, kecamatan)
	case "peserta":
		return s.exportPeserta(ctx, jenjang, format, sekolahID, jalurID, status, kecamatan)
	case "jalur":
		return s.exportJalur(ctx, jenjang, format)
	default:
		return nil, fmt.Errorf("tipe data tidak dikenali: %s", dataType)
	}
}

func (s *AdminDinasService) exportSekolah(ctx context.Context, jenjang, format string, kecamatan string) ([]byte, error) {
	sekolahs, err := s.GetAllSekolah(ctx, jenjang, kecamatan)
	if err != nil {
		return nil, err
	}

	headers := []string{"Nama Sekolah", "Kecamatan", "Kuota", "Pendaftar", "Diterima", "Ditolak", "Sisa Kuota"}
	var rows [][]string
	for _, s := range sekolahs {
		rows = append(rows, []string{
			s.NamaSekolah,
			s.Kecamatan,
			strconv.Itoa(s.Kuota),
			strconv.Itoa(s.TotalPendaftar),
			strconv.Itoa(s.Diterima),
			strconv.Itoa(s.Ditolak),
			strconv.Itoa(s.SisaKuota),
		})
	}

	return buildFile(format, "Laporan Sekolah", headers, rows)
}

func (s *AdminDinasService) exportPeserta(ctx context.Context, jenjang, format string, sekolahID, jalurID int, status string, kecamatan string) ([]byte, error) {
	// Ambil semua peserta (limit besar) dengan filter
	pesertas, err := s.GetAllPeserta(ctx, jenjang, 20000, 0, sekolahID, jalurID, status, kecamatan)
	if err != nil {
		return nil, err
	}

	headers := []string{"No Pendaftaran", "Nama", "NIK", "JK", "Tempat Lahir", "Tanggal Lahir", "Jalur", "Pilihan 1", "Pilihan 2", "Pilihan 3", "Status Berkas", "Tanggal Daftar"}
	var rows [][]string
	for _, p := range pesertas {
		sBerkas := "-"
		if p.StatusBerkas != nil {
			sBerkas = *p.StatusBerkas
		}
		rows = append(rows, []string{
			p.NoPendaftaran, p.Nama, p.NIK, p.JenisKelamin, p.TempatLahir, p.TanggalLahir,
			p.Jalur, p.SekolahPilihan1, p.SekolahPilihan2, p.SekolahPilihan3, sBerkas, p.CreatedAt.Format("2006-01-02 15:04"),
		})
	}

	return buildFile(format, "Laporan Peserta", headers, rows)
}

func (s *AdminDinasService) exportJalur(ctx context.Context, jenjang, format string) ([]byte, error) {
	laporan, err := s.GetLaporanPerJalur(ctx, jenjang)
	if err != nil {
		return nil, err
	}

	headers := []string{"Nama Jalur", "Total Pendaftar", "Diterima", "Ditolak"}
	var rows [][]string
	for _, l := range laporan {
		rows = append(rows, []string{
			l.Jalur,
			strconv.Itoa(l.Total),
			strconv.Itoa(l.Diterima),
			strconv.Itoa(l.Ditolak),
		})
	}

	return buildFile(format, "Laporan Per Jalur", headers, rows)
}

// NewAdminDinasService creates new admin dinas service
func NewAdminDinasService(pesertaRepo interface{}, sekolahRepo interface{}) *AdminDinasService {
	return &AdminDinasService{db: database.DB}
}

// GetAllSekolah retrieves all sekolah summary with optional filters
func (s *AdminDinasService) GetAllSekolah(ctx context.Context, jenjang string, kecamatan string) ([]models.SekolahDinasSummary, error) {
	var sekolahs []models.SekolahDinasSummary

	query := "SELECT " +
		"s.id as id, " +
		"s.npsn as npsn, " +
		"s.nama_sekolah as nama_sekolah, " +
		"s.jenjang as jenjang, " +
		"COALESCE(k.nama_kecamatan, '') as kecamatan, " +
		"COALESCE(s.no_telp, '') as no_telp, " +
		"COALESCE(s.website, '') as website, " +
		"s.lat as lat, " +
		"s.long as `long`, " +
		"s.status as status, " +
		"COALESCE(s.total_quota, 0) as kuota, " +
		"COALESCE(p1.total_pendaftar, 0) as total_pendaftar, " +
		"COALESCE(p1.pending_verifikasi, 0) as pending_verifikasi, " +
		"COALESCE(p1.diterima, 0) as diterima, " +
		"COALESCE(p1.ditolak, 0) as ditolak " +
		"FROM ms_sekolah s " +
		"LEFT JOIN ms_kelurahan k ON s.idkelurahan = k.idkelurahan " +
		"LEFT JOIN ( " +
		"	SELECT " +
		"		sekolah_id, " +
		"		SUM(total_pendaftar) as total_pendaftar, " +
		"		SUM(pending_verifikasi) as pending_verifikasi, " +
		"		SUM(diterima) as diterima, " +
		"		SUM(ditolak) as ditolak " +
		"	FROM ( " +
		"		/* Pendaftar Pilihan 1 */ " +
		"		SELECT " +
		"			p.idsekolah1 as sekolah_id, " +
		"			COUNT(*) as total_pendaftar, " +
		"			SUM(CASE WHEN p.status_berkas IN ('PENDING', 'TERVERIFIKASI') OR p.status_berkas IS NULL THEN 1 ELSE 0 END) as pending_verifikasi, " +
		"			0 as diterima, " +
		"			SUM(CASE WHEN p.status_berkas = 'DITOLAK' THEN 1 ELSE 0 END) as ditolak " +
		"		FROM ps_spmb p " +
		"		WHERE p.idsekolah1 IS NOT NULL " +
		"		GROUP BY p.idsekolah1 " +
		" " +
		"		UNION ALL " +
		" " +
		"		/* Pendaftar Pilihan 2 - Hanya yang BELUM LULUS di sekolah lain */ " +
		"		SELECT " +
		"			p.idsekolah2 as sekolah_id, " +
		"			COUNT(*) as total_pendaftar, " +
		"			SUM(CASE WHEN p.status_berkas IN ('PENDING', 'TERVERIFIKASI') OR p.status_berkas IS NULL THEN 1 ELSE 0 END) as pending_verifikasi, " +
		"			0 as diterima, " +
		"			SUM(CASE WHEN p.status_berkas = 'DITOLAK' THEN 1 ELSE 0 END) as ditolak " +
		"		FROM ps_spmb p " +
		"		LEFT JOIN ps_jalur pj_acc ON p.idps = pj_acc.idps AND pj_acc.status_spmb = 1 " +
		"		WHERE p.idsekolah2 IS NOT NULL " +
		"		  AND pj_acc.id IS NULL /* Belum diterima di manapun */ " +
		"		GROUP BY p.idsekolah2 " +
		" " +
		"		UNION ALL " +
		" " +
		"		/* Diterima (Source of truth: ps_jalur) */ " +
		"		SELECT " +
		"			j.idsekolah as sekolah_id, " +
		"			0 as total_pendaftar, " +
		"			0 as pending_verifikasi, " +
		"			COUNT(*) as diterima, " +
		"			0 as ditolak " +
		"		FROM ps_jalur j " +
		"		WHERE j.status_spmb = 1 " +
		"		GROUP BY j.idsekolah " +
		"	) combined_pendaftar " +
		"	GROUP BY sekolah_id " +
		") p1 ON s.id = p1.sekolah_id " +
		"WHERE 1=1 "
	args := []interface{}{}

	jenjang = strings.TrimSpace(jenjang)
	if jenjang != "" && !strings.EqualFold(jenjang, "ALL") {
		query += " AND s.jenjang = ? "
		args = append(args, strings.ToUpper(jenjang))
	}

	if kecamatan != "" && kecamatan != "ALL" {
		query += " AND k.nama_kecamatan = ?"
		args = append(args, kecamatan)
	}

	query += " ORDER BY s.nama_sekolah ASC"

	err := s.db.WithContext(ctx).Raw(query, args...).Scan(&sekolahs).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get all sekolah summary: %w", err)
	}

	// Calculate Sisa Kuota
	for i := range sekolahs {
		sekolahs[i].SisaKuota = sekolahs[i].Kuota - sekolahs[i].Diterima
	}

	return sekolahs, nil
}

// GetGlobalStatistics retrieves global statistics for dinas
func (s *AdminDinasService) GetGlobalStatistics(ctx context.Context, jenjang string) (*models.GlobalStat, error) {
	var stat models.GlobalStat

	// Get total sekolah
	var totalSekolah int64
	err := s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = ?", jenjang).Count(&totalSekolah).Error
	if err != nil {
		return nil, fmt.Errorf("failed to count sekolah: %w", err)
	}
	stat.TotalSekolah = int(totalSekolah)

	// Get peserta statistics
	var stats struct {
		TotalPeserta      int64
		PendingVerifikasi int64
		Diterima          int64
		Ditolak           int64
		BelumKonfirmasi   int64
	}

	err = s.db.WithContext(ctx).Raw(`
		SELECT
			COUNT(DISTINCT p.id) as total_peserta,
			COUNT(DISTINCT CASE WHEN p.status_berkas IN ('PENDING', 'TERVERIFIKASI') OR p.status_berkas IS NULL OR p.status_berkas = '' THEN p.id END) as pending_verifikasi,
			COUNT(DISTINCT pj.id) as diterima,
			COUNT(DISTINCT CASE WHEN p.status_berkas = 'DITOLAK' THEN p.id END) as ditolak,
			COUNT(DISTINCT CASE WHEN p.self_konfirmation = 0 THEN p.id END) as belum_konfirmasi
		FROM ps_spmb p
		JOIN auth_users u ON p.idps = u.id
		LEFT JOIN ps_jalur pj ON p.idps = pj.idps AND pj.status_spmb = 1
		WHERE u.jenjang = ?
	`, jenjang).Scan(&stats).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get statistics: %w", err)
	}

	var totalDayaTampung int64
	err = s.db.WithContext(ctx).Table("ms_sekolah").
		Where("jenjang = ? AND status = 1", jenjang).
		Select("COALESCE(SUM(total_quota), 0)").Row().Scan(&totalDayaTampung)
	if err != nil {
		return nil, fmt.Errorf("failed to sum total_quota: %w", err)
	}

	stat.TotalPeserta = int(stats.TotalPeserta)
	stat.PendingVerifikasi = int(stats.PendingVerifikasi)
	stat.Diterima = int(stats.Diterima)
	stat.Ditolak = int(stats.Ditolak)
	stat.BelumKonfirmasi = int(stats.BelumKonfirmasi)
	stat.TotalDayaTampung = int(totalDayaTampung)
	stat.SisaDayaTampung = stat.TotalDayaTampung - stat.Diterima

	// Get SD specific for capacity boxes
	var sdDaya, sdDiterima int64
	s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = 'SD' AND status = 1").Select("COALESCE(SUM(total_quota), 0)").Row().Scan(&sdDaya)
	s.db.WithContext(ctx).Raw(`
		SELECT COUNT(DISTINCT p.id) FROM ps_spmb p
		JOIN ms_sekolah s ON (p.idsekolah1 = s.id OR p.idsekolah2 = s.id)
		WHERE s.jenjang = 'SD' AND p.status_berkas = 'DITERIMA'
	`).Scan(&sdDiterima)
	stat.DayaTampungSD = int(sdDaya)
	stat.DiterimaSD = int(sdDiterima)
	stat.SisaDayaTampungSD = int(sdDaya - sdDiterima)

	// Get SMP specific for capacity boxes
	var smpDaya, smpDiterima int64
	s.db.WithContext(ctx).Table("ms_sekolah").Where("jenjang = 'SMP' AND status = 1").Select("COALESCE(SUM(total_quota), 0)").Row().Scan(&smpDaya)
	s.db.WithContext(ctx).Raw(`
		SELECT COUNT(DISTINCT p.id) FROM ps_spmb p
		JOIN ms_sekolah s ON (p.idsekolah1 = s.id OR p.idsekolah2 = s.id)
		WHERE s.jenjang = 'SMP' AND p.status_berkas = 'DITERIMA'
	`).Scan(&smpDiterima)
	stat.DayaTampungSMP = int(smpDaya)
	stat.DiterimaSMP = int(smpDiterima)
	stat.SisaDayaTampungSMP = int(smpDaya - smpDiterima)

	return &stat, nil
}

// GetAllPeserta retrieves all peserta with optional filters
func (s *AdminDinasService) GetAllPeserta(ctx context.Context, jenjang string, limit, offset int, sekolahID, jalurID int, status string, kecamatan string) ([]models.PesertaWithBerkas, error) {
	var pesertas []models.PesertaWithBerkas

	query := `
		SELECT
			p.id,
			p.idps,
			u.jenjang as jenjang,
			COALESCE(p.no_pendaftaran, '') as no_pendaftaran,
			COALESCE(p.nama_lengkap, '') as nama,
			COALESCE(p.nama_lengkap, '') as nama_lengkap,
			COALESCE(p.nik, '') as nik,
			COALESCE(p.nisn, '') as nisn,
			COALESCE(p.jenis_kelamin, '') as jenis_kelamin,
			COALESCE(p.tempat_lahir, '') as tempat_lahir,
			COALESCE(CAST(p.tanggal_lahir AS CHAR), '') as tanggal_lahir,
			COALESCE(k.nama_kecamatan, '') as kecamatan,
			COALESCE(p.nama_ayah, '') as nama_ayah,
			COALESCE(p.nik_ayah, '') as nik_ayah,
			COALESCE(mpa.nama_pekerjaan, '') as pekerjaan_ayah,
			COALESCE(mpda.nama_pendidikan, '') as pendidikan_ayah,
			COALESCE(p.no_hp_ayah, '') as no_hp_ayah,
			COALESCE(p.alamat_ayah, '') as alamat_ayah,
			COALESCE(p.nama_ibu, '') as nama_ibu,
			COALESCE(p.nik_ibu, '') as nik_ibu,
			COALESCE(mpi.nama_pekerjaan, '') as pekerjaan_ibu,
			COALESCE(mpdi.nama_pendidikan, '') as pendidikan_ibu,
			COALESCE(p.no_hp_ibu, '') as no_hp_ibu,
			COALESCE(p.alamat_ibu, '') as alamat_ibu,
			COALESCE(p.no_hp, '') as no_hp,
			COALESCE(p.alamat_no_hp, '') as alamat_no_hp,
			COALESCE(p.asal_sekolah, '') as asal_sekolah,
			COALESCE(p.desil, 0) as desil,
			u.email,
			COALESCE(p.idjalur, pjp.idjalur, mj.idjalur, pj.idjalur, 0) as id_jalur,
			COALESCE(mjp.nama_jalur, mjp2.nama_jalur, mj.nama_jalur, mj2.nama_jalur, '') as jalur,
			p.idsekolah1,
			p.idsekolah2,
			p.idsekolah3,
			COALESCE(s1.nama_sekolah, '') as sekolah_pilihan1,
			COALESCE(s2.nama_sekolah, '') as sekolah_pilihan2,
			COALESCE(s3.nama_sekolah, '') as sekolah_pilihan3,
			COALESCE(s1.nama_sekolah, '') as nama_sekolah1,
			COALESCE(s2.nama_sekolah, '') as nama_sekolah2,
			COALESCE(s3.nama_sekolah, '') as nama_sekolah3,
			COALESCE(s1.npsn, '') as npsn1,
			COALESCE(s2.npsn, '') as npsn2,
			COALESCE(s3.npsn, '') as npsn3,
			COALESCE(sditerima.nama_sekolah, '') as sekolah_diterima,
			COALESCE(jditerima.nama_jalur, '') as jalur_diterima,
			p.status_berkas,
			p.catatan_berkas,
			p.self_konfirmation as self_konfirmasi,
			p.complete_datadiri,
			p.complete_perwalian,
			p.complete_berkas,
			p.created_at
		FROM ps_spmb p
		LEFT JOIN auth_users u ON p.idps = u.id
		LEFT JOIN ms_jalurspmb mj ON u.idjalur = mj.idjalur
		LEFT JOIN ms_jalurspmb mjp ON p.idjalur = mjp.idjalur
		LEFT JOIN (
			SELECT
				idps,
				CAST(
					SUBSTRING_INDEX(
						GROUP_CONCAT(idjalur ORDER BY (status_spmb = 1) DESC, (pilihan = 1) DESC, metatime DESC SEPARATOR ','),
						',',
						1
					) AS UNSIGNED
				) AS idjalur
			FROM ps_jalur
			GROUP BY idps
		) pjp ON pjp.idps = p.idps
		LEFT JOIN ms_jalurspmb mjp2 ON pjp.idjalur = mjp2.idjalur
		LEFT JOIN ps_jalur pj ON pj.idps = p.idps AND pj.pilihan = 1
		LEFT JOIN ms_jalurspmb mj2 ON pj.idjalur = mj2.idjalur
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
		LEFT JOIN ms_sekolah s3 ON p.idsekolah3 = s3.id
		LEFT JOIN ms_kelurahan k ON p.idkelurahan = k.idkelurahan
		LEFT JOIN ps_jalur pj_acc ON pj_acc.idps = p.idps AND pj_acc.status_spmb = 1
		LEFT JOIN ms_sekolah sditerima ON pj_acc.idsekolah = sditerima.id
		LEFT JOIN ms_jalurspmb jditerima ON pj_acc.idjalur = jditerima.idjalur
		LEFT JOIN ms_pekerjaan mpa ON p.pekerjaan_ayah = mpa.idpekerjaan
		LEFT JOIN ms_pendidikan mpda ON p.pendidikan_ayah = mpda.idpendidikan
		LEFT JOIN ms_pekerjaan mpi ON p.pekerjaan_ibu = mpi.idpekerjaan
		LEFT JOIN ms_pendidikan mpdi ON p.pendidikan_ibu = mpdi.idpendidikan
		WHERE u.jenjang = ?
	`
	args := []interface{}{jenjang}

	if sekolahID > 0 {
		query += " AND (p.idsekolah1 = ? OR p.idsekolah2 = ? OR p.idsekolah3 = ?)"
		args = append(args, sekolahID, sekolahID, sekolahID)
	}

	if jalurID > 0 {
		query += " AND (p.idjalur = ? OR pjp.idjalur = ? OR mj.idjalur = ? OR pj.idjalur = ?)"
		args = append(args, jalurID, jalurID, jalurID, jalurID)
	}

	if status != "" && status != "ALL" {
		query += " AND p.status_berkas = ?"
		args = append(args, status)
	}

	if kecamatan != "" && kecamatan != "ALL" {
		query += " AND k.nama_kecamatan = ?"
		args = append(args, kecamatan)
	}

	query += " ORDER BY p.created_at DESC LIMIT ? OFFSET ?"
	args = append(args, limit, offset)

	err := s.db.WithContext(ctx).Raw(query, args...).Scan(&pesertas).Error
	if err != nil {
		return nil, fmt.Errorf("failed to query peserta: %w", err)
	}

	return pesertas, nil
}

func (s *AdminDinasService) GetSekolahDetail(ctx context.Context, sekolahID int) (*models.SekolahDetailWithPeserta, error) {
	var sekolah models.SekolahDetailWithPeserta

	// Get sekolah info
	var rawSekolah struct {
		models.SekolahDetailWithPeserta
		RawPhotos string `gorm:"column:photos"`
	}

	err := s.db.WithContext(ctx).Raw(`
		SELECT
			s.id as sekolah_id,
			s.nama_sekolah,
			s.jenjang,
			COALESCE(s.alamat, '') as alamat,
			COALESCE(k.nama_kecamatan, '') as kecamatan,
			COALESCE(s.npsn, '') as npsn,
			COALESCE(s.no_telp, '') as no_telp,
			COALESCE(s.website, '') as website,
			s.lat,
			s.long,
			s.quota_zonasi,
			s.quota_afirmasi,
			s.quota_perpindahan,
			s.quota_prestasi,
			COALESCE(s.total_quota, 0) as kuota,
			s.status,
			s.photos
		FROM ms_sekolah s
		LEFT JOIN ms_kelurahan k ON s.idkelurahan = k.idkelurahan
		WHERE s.id = ?
	`, sekolahID).Scan(&rawSekolah).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get sekolah: %w", err)
	}

	sekolah = rawSekolah.SekolahDetailWithPeserta

	// Parse photos
	if rawSekolah.RawPhotos != "" {
		var photos []string
		if err := json.Unmarshal([]byte(rawSekolah.RawPhotos), &photos); err == nil {
			sekolah.Photos = photos
		}
	}

	// Get peserta statistics for this sekolah
	var stats struct {
		TotalPendaftar    int
		PendingVerifikasi int
		Diterima          int
		Ditolak           int
	}

	err = s.db.WithContext(ctx).Raw(`
		SELECT
			COUNT(DISTINCT p.id) as total_pendaftar,
			COUNT(DISTINCT CASE WHEN UPPER(p.status_berkas) IN ('PENDING', '') OR p.status_berkas IS NULL THEN p.id END) as pending_verifikasi,
			COUNT(DISTINCT CASE WHEN UPPER(p.status_berkas) IN ('DITERIMA', 'APPROVED') THEN p.id END) as diterima,
			COUNT(DISTINCT CASE WHEN UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED') THEN p.id END) as ditolak
		FROM ps_spmb p
		WHERE (p.idsekolah1 = ? OR p.idsekolah2 = ? OR p.idsekolah3 = ?)
	`, sekolahID, sekolahID, sekolahID).Scan(&stats).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get statistics: %w", err)
	}

	sekolah.TotalPendaftar = stats.TotalPendaftar
	sekolah.PendingVerifikasi = stats.PendingVerifikasi
	sekolah.Diterima = stats.Diterima
	sekolah.Ditolak = stats.Ditolak
	sekolah.SisaKuota = sekolah.Kuota - sekolah.Diterima

	// Get Jalur Quotas for this sekolah
	var jalurQuotas []models.SekolahPathQuota
	err = s.db.WithContext(ctx).Raw(`
		SELECT
			sk.idjalur,
			mj.nama_jalur,
			sk.kuota,
			COALESCE(terisi_count.total, 0) as terisi
		FROM ms_sekolah_kuota sk
		JOIN ms_jalurspmb mj ON sk.idjalur = mj.idjalur
		LEFT JOIN (
			SELECT
				idsekolah as sekolah_id,
				idjalur,
				COUNT(*) as total
			FROM ps_jalur
			WHERE status_spmb = 1
			GROUP BY idsekolah, idjalur
		) terisi_count ON sk.idsekolah = terisi_count.sekolah_id AND sk.idjalur = terisi_count.idjalur
		WHERE sk.idsekolah = ?
	`, sekolahID).Scan(&jalurQuotas).Error
	if err == nil {
		sekolah.JalurQuotas = jalurQuotas
	}

	// Get list of pesertas for this sekolah (termasuk koordinat untuk hitung jarak)
	var pesertas []models.PesertaSimple
	err = s.db.WithContext(ctx).Raw(`
		SELECT
			p.id,
			COALESCE(p.no_pendaftaran, '') as no_pendaftaran,
			COALESCE(p.nama_lengkap, '') as nama,
			COALESCE(mj.nama_jalur, '') as jalur,
			CASE
				WHEN UPPER(p.status_berkas) IN ('DITERIMA', 'APPROVED') THEN 'DITERIMA'
				WHEN UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED') THEN 'DITOLAK'
				ELSE COALESCE(UPPER(p.status_berkas), 'PENDING')
			END as status_berkas,
			p.created_at,
			p.lat as peserta_lat,
			p.`+"`long`"+` as peserta_long
		FROM ps_spmb p
		LEFT JOIN ms_jalurspmb mj ON p.idjalur = mj.idjalur
		WHERE (p.idsekolah1 = ? OR p.idsekolah2 = ? OR p.idsekolah3 = ?)
		ORDER BY p.created_at DESC
	`, sekolahID, sekolahID, sekolahID).Scan(&pesertas).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get pesertas: %w", err)
	}

	// Hitung jarak haversine untuk jalur berbasis jarak (domisili/afirmasi/zonasi)
	for i := range pesertas {
		if isDistanceBasedJalur(pesertas[i].Jalur) {
			if sekolah.Lat != nil && sekolah.Long != nil &&
				pesertas[i].PesertaLat != nil && pesertas[i].PesertaLong != nil {
				km := haversineDistanceKm(
					*sekolah.Lat, *sekolah.Long,
					*pesertas[i].PesertaLat, *pesertas[i].PesertaLong,
				)
				pesertas[i].JarakKm = km
				pesertas[i].JarakDisplay = formatJarakDisplay(km)
			} else {
				pesertas[i].JarakKm = -1
				pesertas[i].JarakDisplay = "-"
			}
		}
	}

	sekolah.Pesertas = pesertas

	sekolah.JalurQuotas = jalurQuotas

	return &sekolah, nil
}

// GetLaporanPerJalur retrieves report per jalur
func (s *AdminDinasService) GetLaporanPerJalur(ctx context.Context, jenjang string) ([]models.LaporanJalur, error) {
	var laporan []models.LaporanJalur

	// Start from ms_jalurspmb to ensure we include jalurs with 0 pendaftar
	query := `
		SELECT
			COALESCE(mj.idjalur, 0) as idjalur,
			COALESCE(mj.nama_jalur, 'Tidak Diketahui') as jalur,
			COUNT(DISTINCT p.id) as total,
			COUNT(DISTINCT CASE WHEN p.status_berkas = 'DITERIMA' THEN p.id END) as diterima,
			COUNT(DISTINCT CASE WHEN p.status_berkas = 'DITOLAK' THEN p.id END) as ditolak
		FROM ms_jalurspmb mj
		LEFT JOIN auth_users u ON mj.idjalur = u.idjalur
		LEFT JOIN ps_spmb p ON u.id = p.idps
		WHERE mj.jenjang = ?
		GROUP BY mj.idjalur, mj.nama_jalur
		ORDER BY mj.nama_jalur
	`

	err := s.db.WithContext(ctx).Raw(query, jenjang).Scan(&laporan).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get laporan per jalur: %w", err)
	}

	return laporan, nil
}

// GetDinasAdmins retrieves all admin users that are visible from the dinas dashboard.
func (s *AdminDinasService) GetDinasAdmins(ctx context.Context) ([]models.AdminUser, error) {
	var admins []models.AdminUser

	err := s.db.WithContext(ctx).
		Order("role ASC, created_at DESC").
		Find(&admins).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get dinas admins: %w", err)
	}

	return admins, nil
}

func (s *AdminDinasService) CreateDinasAdmin(ctx context.Context, req *DinasAdminFormRequest) error {
	username := strings.TrimSpace(req.Username)
	email := strings.TrimSpace(req.Email)
	fullName := strings.TrimSpace(req.FullName)
	role := strings.TrimSpace(req.Role)
	phone := normalizePhoneNumber(req.Phone)

	if username == "" || email == "" || fullName == "" || role == "" {
		return errors.New("username, email, nama lengkap, dan role wajib diisi")
	}
	if req.Password == "" {
		return errors.New("password wajib diisi")
	}
	if (role == "sekolah" || role == "kepala_sekolah") && req.SekolahID == nil {
		return errors.New("sekolah wajib dipilih untuk role sekolah/kepala_sekolah")
	}

	var count int64
	if err := s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("username = ?", username).Count(&count).Error; err == nil && count > 0 {
		return ErrAdminExists
	}
	if err := s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("email = ?", email).Count(&count).Error; err == nil && count > 0 {
		return ErrEmailExists
	}
	if phone != "" {
		if err := s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("phone = ?", phone).Count(&count).Error; err == nil && count > 0 {
			return ErrPhoneExists
		}
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("gagal hash password: %w", err)
	}

	admin := models.AdminUser{
		Username:     username,
		Email:        email,
		PasswordHash: string(hashedPassword),
		FullName:     fullName,
		Role:         role,
		Phone:        phone,
		IsActive:     req.IsActive,
	}
	if role == "sekolah" || role == "kepala_sekolah" {
		admin.SekolahID = req.SekolahID
	}
	if !admin.IsActive {
		admin.IsActive = true
	}

	if err := s.db.WithContext(ctx).Create(&admin).Error; err != nil {
		return fmt.Errorf("failed to create admin: %w", err)
	}

	return nil
}

func (s *AdminDinasService) UpdateDinasAdmin(ctx context.Context, id int, req *DinasAdminFormRequest) error {
	var existing models.AdminUser
	if err := s.db.WithContext(ctx).Where("id = ?", id).First(&existing).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrAdminNotFound
		}
		return err
	}

	updates := map[string]interface{}{}
	username := strings.TrimSpace(req.Username)
	email := strings.TrimSpace(req.Email)
	fullName := strings.TrimSpace(req.FullName)
	role := strings.TrimSpace(req.Role)
	phone := normalizePhoneNumber(req.Phone)

	if username != "" && username != existing.Username {
		var count int64
		if err := s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("username = ? AND id != ?", username, id).Count(&count).Error; err == nil && count > 0 {
			return ErrAdminExists
		}
		updates["username"] = username
	}

	if email != "" && email != existing.Email {
		var count int64
		if err := s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("email = ? AND id != ?", email, id).Count(&count).Error; err == nil && count > 0 {
			return ErrEmailExists
		}
		updates["email"] = email
	}

	if fullName != "" && fullName != existing.FullName {
		updates["full_name"] = fullName
	}

	if role != "" && role != existing.Role {
		updates["role"] = role
	}

	if phone != "" && phone != existing.Phone {
		var count int64
		if err := s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("phone = ? AND id != ?", phone, id).Count(&count).Error; err == nil && count > 0 {
			return ErrPhoneExists
		}
		updates["phone"] = phone
	}

	if req.Password != "" {
		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			return fmt.Errorf("gagal hash password: %w", err)
		}
		updates["password_hash"] = string(hashedPassword)
	}

	if req.Role != "" {
		if req.Role == "sekolah" || req.Role == "kepala_sekolah" {
			if req.SekolahID == nil {
				return errors.New("sekolah wajib dipilih untuk role sekolah/kepala_sekolah")
			}
			updates["sekolah_id"] = req.SekolahID
		} else {
			updates["sekolah_id"] = nil
		}
	}

	updates["is_active"] = req.IsActive
	updates["updated_at"] = time.Now()

	if len(updates) == 1 {
		return errors.New("tidak ada data yang diubah")
	}

	if err := s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("id = ?", id).Updates(updates).Error; err != nil {
		return fmt.Errorf("failed to update admin: %w", err)
	}

	return nil
}

func (s *AdminDinasService) DeleteDinasAdmin(ctx context.Context, id int) error {
	result := s.db.WithContext(ctx).Delete(&models.AdminUser{}, id)
	if result.Error != nil {
		return fmt.Errorf("failed to delete admin: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return ErrAdminNotFound
	}
	return nil
}

func (s *AdminDinasService) ResetDinasAdminPassword(ctx context.Context, id int, newPassword string) error {
	if strings.TrimSpace(newPassword) == "" {
		return errors.New("password baru wajib diisi")
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("gagal hash password: %w", err)
	}

	result := s.db.WithContext(ctx).Model(&models.AdminUser{}).
		Where("id = ?", id).
		Updates(map[string]interface{}{
			"password_hash": string(hashedPassword),
			"updated_at":    time.Now(),
		})
	if result.Error != nil {
		return fmt.Errorf("failed to reset password: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return ErrAdminNotFound
	}
	return nil
}

func (s *AdminDinasService) ImportDinasAdminsFromExcel(ctx context.Context, fileBytes []byte) ([]ImportAdminResult, error) {
	f, err := excelize.OpenReader(bytes.NewReader(fileBytes))
	if err != nil {
		return nil, fmt.Errorf("gagal membaca file Excel: %w", err)
	}
	defer f.Close()

	sheetName := f.GetSheetName(0)
	rows, err := f.GetRows(sheetName)
	if err != nil || len(rows) < 2 {
		return nil, fmt.Errorf("file Excel kosong atau format tidak valid")
	}

	var results []ImportAdminResult
	for i, row := range rows[1:] {
		rowNum := i + 2
		if len(row) < 4 {
			results = append(results, ImportAdminResult{Row: rowNum, Success: false, Message: "kolom tidak lengkap"})
			continue
		}

		username := strings.TrimSpace(row[0])
		email := strings.TrimSpace(row[1])
		password := strings.TrimSpace(row[2])
		fullName := strings.TrimSpace(row[3])
		role := "dinas"
		if len(row) > 4 && strings.TrimSpace(row[4]) != "" {
			role = strings.TrimSpace(row[4])
		}
		phone := ""
		if len(row) > 5 {
			phone = strings.TrimSpace(row[5])
		}
		var sekolahID *int
		if len(row) > 6 && strings.TrimSpace(row[6]) != "" {
			if id, err2 := strconv.Atoi(strings.TrimSpace(row[6])); err2 == nil {
				sekolahID = &id
			}
		}

		req := &DinasAdminFormRequest{
			Username:  username,
			Email:     email,
			Password:  password,
			FullName:  fullName,
			Role:      role,
			SekolahID: sekolahID,
			Phone:     phone,
			IsActive:  true,
		}
		if err := s.CreateDinasAdmin(ctx, req); err != nil {
			results = append(results, ImportAdminResult{Row: rowNum, Success: false, Message: err.Error(), Data: username})
			continue
		}
		results = append(results, ImportAdminResult{Row: rowNum, Success: true, Message: "berhasil dibuat", Data: username})
	}

	return results, nil
}

// JalurMaster represents a jalur entry from ms_jalurspmb
type JalurMaster struct {
	IDJalur   int    `json:"idjalur" gorm:"column:idjalur"`
	NamaJalur string `json:"nama_jalur" gorm:"column:nama_jalur"`
	Jenjang   string `json:"jenjang" gorm:"column:jenjang"`
}

// GetJalurMaster retrieves all jalur from ms_jalurspmb for a given jenjang
func (s *AdminDinasService) GetJalurMaster(ctx context.Context, jenjang string) ([]JalurMaster, error) {
	var jalurs []JalurMaster
	err := s.db.WithContext(ctx).Raw(`
		SELECT idjalur, nama_jalur, jenjang
		FROM ms_jalurspmb
		WHERE jenjang = ?
		ORDER BY urutan_tahap ASC, idjalur ASC
	`, jenjang).Scan(&jalurs).Error
	if err != nil {
		return []JalurMaster{}, nil
	}
	return jalurs, nil
}

// GetTrendAnalysis retrieves trend analysis data with filters
func (s *AdminDinasService) GetTrendAnalysis(ctx context.Context, jenjang string, kecamatan string) (*models.TrendAnalysis, error) {
	var trend models.TrendAnalysis

	baseQuery := `
		FROM ps_spmb p
		JOIN auth_users u ON p.idps = u.id
		LEFT JOIN ms_kelurahan k ON p.idkelurahan = k.idkelurahan
		WHERE 1=1
	`
	args := []interface{}{}

	if jenjang != "" {
		baseQuery += " AND u.jenjang = ?"
		args = append(args, jenjang)
	}
	if kecamatan != "" && kecamatan != "ALL" {
		baseQuery += " AND k.nama_kecamatan = ?"
		args = append(args, kecamatan)
	}

	// Get today's registrations
	todayQuery := "SELECT COUNT(DISTINCT p.id) " + baseQuery + " AND DATE(p.created_at) = CURRENT_DATE"
	err := s.db.WithContext(ctx).Raw(todayQuery, args...).Scan(&trend.HariIni).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get today's trend: %w", err)
	}

	// Get last 7 days daily registrations
	var history []models.DailyStat
	historyQuery := `
		SELECT DATE_FORMAT(p.created_at, '%Y-%m-%d') as date, COUNT(DISTINCT p.id) as total ` +
		baseQuery +
		` AND p.created_at >= DATE_SUB(CURRENT_DATE, INTERVAL 6 DAY)
		GROUP BY date
		ORDER BY date ASC
	`
	err = s.db.WithContext(ctx).Raw(historyQuery, args...).Scan(&history).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get history trend: %w", err)
	}
	trend.History = history

	return &trend, nil
}

// GetAuditTrail retrieves audit trail logs
func (s *AdminDinasService) GetAuditTrail(ctx context.Context) ([]models.AuditLog, error) {
	var logs []models.AuditLog

	err := s.db.WithContext(ctx).Table("audit_logs").
		Order("created_at DESC").
		Limit(100).
		Find(&logs).Error
	if err != nil {
		// Tabel mungkin belum ada — return empty tanpa error
		return []models.AuditLog{}, nil
	}

	return logs, nil
}

// CompareSchools compares two schools
func (s *AdminDinasService) CompareSchools(ctx context.Context, sekolah1ID, sekolah2ID int) (*models.SekolahComparison, error) {
	var comparison models.SekolahComparison

	// Get sekolah 1 info
	var sekolah1 struct {
		Nama           string
		TotalPendaftar int
	}

	err := s.db.WithContext(ctx).Raw(`
		SELECT s.nama_sekolah as nama, COUNT(DISTINCT p.id) as total_pendaftar
		FROM ms_sekolah s
		LEFT JOIN ps_spmb p ON (p.idsekolah1 = s.id OR p.idsekolah2 = s.id)
		WHERE s.id = ?
		GROUP BY s.id, s.nama_sekolah
	`, sekolah1ID).Scan(&sekolah1).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get sekolah1: %w", err)
	}

	comparison.Sekolah1 = sekolah1.Nama
	comparison.Total1 = sekolah1.TotalPendaftar

	// Get sekolah 2 info
	var sekolah2 struct {
		Nama           string
		TotalPendaftar int
	}

	err = s.db.WithContext(ctx).Raw(`
		SELECT s.nama_sekolah as nama, COUNT(DISTINCT p.id) as total_pendaftar
		FROM ms_sekolah s
		LEFT JOIN ps_spmb p ON (p.idsekolah1 = s.id OR p.idsekolah2 = s.id)
		WHERE s.id = ?
		GROUP BY s.id, s.nama_sekolah
	`, sekolah2ID).Scan(&sekolah2).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get sekolah2: %w", err)
	}

	comparison.Sekolah2 = sekolah2.Nama
	comparison.Total2 = sekolah2.TotalPendaftar

	return &comparison, nil
}

// KuotaDetailRow adalah baris data utilisasi per jenjang × jalur × sekolah
type KuotaDetailRow struct {
	Jenjang     string  `json:"jenjang"`
	NamaJalur   string  `json:"nama_jalur"`
	NamaSekolah string  `json:"nama_sekolah"`
	Kuota       int     `json:"kuota"`
	Terisi      int     `json:"terisi"`
	Sisa        int     `json:"sisa"`
	Persen      float64 `json:"persen"`
}

func (s *AdminDinasService) GetKuotaDetail(ctx context.Context, jenjang string) ([]KuotaDetailRow, error) {
	var rows []KuotaDetailRow
	q := `
		SELECT ms.jenjang, mj.nama_jalur, ms.nama_sekolah,
		       sk.kuota, sk.terisi, (sk.kuota - sk.terisi) as sisa,
		       CASE WHEN sk.kuota > 0 THEN ROUND(sk.terisi * 100.0 / sk.kuota, 1) ELSE 0 END as persen
		FROM ms_sekolah_kuota sk
		JOIN ms_jalurspmb mj ON mj.idjalur = sk.idjalur
		JOIN ms_sekolah ms ON ms.id = sk.idsekolah
	`
	args := []interface{}{}
	if jenjang != "" {
		q += " WHERE ms.jenjang = ?"
		args = append(args, jenjang)
	}
	q += " ORDER BY ms.jenjang, mj.nama_jalur, ms.nama_sekolah"
	err := s.db.WithContext(ctx).Raw(q, args...).Scan(&rows).Error
	return rows, err
}
