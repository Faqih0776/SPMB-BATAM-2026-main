package service

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/spmb/backend/internal/database"
	"github.com/spmb/backend/internal/models"
	"github.com/spmb/backend/internal/repository"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// AdminSekolahService handles admin sekolah operations
type AdminSekolahService struct {
	db                  *gorm.DB
	pesertaRepo         repository.PesertaRepository
	sekolahRepo         repository.SekolahRepository
	notificationService NotificationService
	cetakService        CetakService
}

// NewAdminSekolahService creates new admin sekolah service
func NewAdminSekolahService(pesertaRepo repository.PesertaRepository, sekolahRepo repository.SekolahRepository, notificationService NotificationService, cetakService CetakService) *AdminSekolahService {
	return &AdminSekolahService{
		db:                  database.DB,
		pesertaRepo:         pesertaRepo,
		sekolahRepo:         sekolahRepo,
		notificationService: notificationService,
		cetakService:        cetakService,
	}
}

// GetDB returns the underlying database instance
func (s *AdminSekolahService) GetDB() *gorm.DB {
	return s.db
}

func (s *AdminSekolahService) hasPesertaColumn(name string) bool {
	return s.db.Migrator().HasColumn(&models.Peserta{}, name)
}

func (s *AdminSekolahService) assignSystemChoice(
	ctx context.Context,
	tx *gorm.DB,
	participantID int,
	idps int,
	jenjang string,
	jalurID int,
	idKelurahan *int,
	excludeIDs []int,
) (int, error) {
	var candidateKelurahan *int
	jalurName, _ := s.pesertaRepo.GetJalurName(ctx, jalurID)
	if isIrisanBasedJalur(jalurName) {
		candidateKelurahan = idKelurahan
	}

	schools, err := s.sekolahRepo.FindAvailableWithQuota(
		ctx,
		jenjang,
		jalurID,
		candidateKelurahan,
		excludeIDs,
		!isIrisanBasedJalur(jalurName),
	)
	if err != nil {
		return 0, err
	}
	if len(schools) == 0 {
		return 0, nil
	}

	newChoice3 := schools[0].ID

	tx.Exec(`DELETE FROM ps_jalur WHERE idps = ? AND pilihan = 3`, idps)
	if err := tx.Exec(
		`INSERT INTO ps_jalur (idps, idjalur, idsekolah, pilihan, status_spmb, metatime) VALUES (?, ?, ?, 3, 0, NOW())`,
		idps, jalurID, newChoice3,
	).Error; err != nil {
		return 0, err
	}

	if s.hasPesertaColumn("idsekolah3") {
		if err := tx.Exec(
			`UPDATE ps_spmb SET idsekolah3 = ?, updated_at = NOW() WHERE id = ?`,
			newChoice3, participantID,
		).Error; err != nil {
			return 0, err
		}
	}

	return newChoice3, nil
}

// GetPesertaBySekolah retrieves all peserta for a specific sekolah (for dashboard)
func (s *AdminSekolahService) GetPesertaBySekolah(ctx context.Context, sekolahID int, jalurID int) ([]models.PesertaWithBerkas, error) {
	var pesertas []models.PesertaWithBerkas
	query := `
		SELECT
			p.id,
			1 as pilihan_sekolah,
			COALESCE(p.no_pendaftaran, '') as no_pendaftaran,
			COALESCE(p.nama_lengkap, '') as nama,
			COALESCE(p.nik, '') as nik,
			COALESCE(p.jenis_kelamin, '') as jenis_kelamin,
			COALESCE(p.tempat_lahir, '') as tempat_lahir,
			COALESCE(CAST(p.tanggal_lahir AS CHAR), '') as tanggal_lahir,
			COALESCE(ma.nama_agama, '') as agama,
			COALESCE(p.alamat, '') as alamat,
			COALESCE(mj.nama_jalur, '') as jalur,
			COALESCE(s1.nama_sekolah, '') as sekolah_pilihan1,
			COALESCE(s2.nama_sekolah, '') as sekolah_pilihan2,
			'' as sekolah_pilihan3,
			COALESCE(s1.nama_sekolah, '') as nama_sekolah1,
			COALESCE(s2.nama_sekolah, '') as nama_sekolah2,
			'' as nama_sekolah3,
			NULL as status_kelulusan,
			p.status_berkas,
			p.catatan_berkas,
			p.self_konfirmation as self_konfirmasi,
			p.complete_datadiri,
			p.complete_perwalian,
			p.complete_berkas,
			p.created_at,
			NULL as kk_url,
			NULL as akte_url,
			NULL as kip_url,
			NULL as pkh_url,
			COALESCE(au.full_name, '') as panitia_tag,
			TIMESTAMPDIFF(HOUR, p.created_at, NOW()) as page_view,
			p.lat AS peserta_lat,
			p.long AS peserta_long,
			COALESCE(mk.namekelurahan, '') as kelurahan,
			COALESCE(mk.nama_kecamatan, '') as kecamatan,
			p.nilai_rapor_avg,
			p.skor_akademik,
			p.skor_non_akademik,
			p.skor_osis,
			p.skor_pramuka,
			p.skor_tka,
			p.total_skor_prestasi,
			p.tingkat_prestasi,
			p.jenis_juara
		FROM ps_spmb p
		LEFT JOIN ms_agama ma ON p.idagama = ma.idagama
		LEFT JOIN ps_jalur pj ON pj.idps = p.idps AND pj.pilihan = 1
		LEFT JOIN ms_jalurspmb mj ON pj.idjalur = mj.idjalur
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
		LEFT JOIN ms_kelurahan mk ON p.idkelurahan = mk.idkelurahan
		LEFT JOIN admin_users au ON p.verified_by_id = au.id
		WHERE p.idsekolah1 = ?
			AND (p.self_konfirmation = 1 OR UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED'))
			AND (UPPER(p.status_berkas) = 'PENDING' OR p.status_berkas IS NULL OR p.status_berkas = '')
		ORDER BY p.created_at DESC
	`

	var err error
	if sekolahID == 0 {
		queryAll := `
			SELECT
				p.id,
				0 as pilihan_sekolah,
				COALESCE(p.no_pendaftaran, '') as no_pendaftaran,
				COALESCE(p.nama_lengkap, '') as nama,
				COALESCE(p.nik, '') as nik,
				COALESCE(p.jenis_kelamin, '') as jenis_kelamin,
				COALESCE(p.tempat_lahir, '') as tempat_lahir,
				COALESCE(CAST(p.tanggal_lahir AS CHAR), '') as tanggal_lahir,
				COALESCE(ma.nama_agama, '') as agama,
				COALESCE(p.alamat, '') as alamat,
				COALESCE(mj.nama_jalur, '') as jalur,
				COALESCE(s1.nama_sekolah, '') as sekolah_pilihan1,
				COALESCE(s2.nama_sekolah, '') as sekolah_pilihan2,
				NULL as status_kelulusan,
				p.status_berkas,
				p.catatan_berkas,
				p.self_konfirmation as self_konfirmasi,
				p.complete_datadiri,
				p.complete_perwalian,
				p.complete_berkas,
				p.created_at,
				NULL as kk_url,
				NULL as akte_url,
				NULL as kip_url,
				NULL as pkh_url,
				COALESCE(au.full_name, '') as panitia_tag,
				TIMESTAMPDIFF(HOUR, p.created_at, NOW()) as page_view,
				p.lat AS peserta_lat,
				p.long AS peserta_long,
				COALESCE(mk.namekelurahan, '') as kelurahan,
				COALESCE(mk.nama_kecamatan, '') as kecamatan,
				p.nilai_rapor_avg,
				p.skor_akademik,
				p.skor_non_akademik,
				p.skor_osis,
				p.skor_pramuka,
				p.skor_tka,
				p.total_skor_prestasi,
				p.tingkat_prestasi,
				p.jenis_juara
			FROM ps_spmb p
			LEFT JOIN ms_agama ma ON p.idagama = ma.idagama
			LEFT JOIN ps_jalur pj ON pj.idps = p.idps AND pj.pilihan = 1
			LEFT JOIN ms_jalurspmb mj ON pj.idjalur = mj.idjalur
			LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
			LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
			LEFT JOIN ms_kelurahan mk ON p.idkelurahan = mk.idkelurahan
			LEFT JOIN admin_users au ON p.verified_by_id = au.id
			WHERE p.self_konfirmation = 1
				AND (UPPER(p.status_berkas) = 'PENDING' OR p.status_berkas IS NULL OR p.status_berkas = '')
			ORDER BY p.created_at DESC
		`
		err = s.db.WithContext(ctx).Raw(queryAll).Scan(&pesertas).Error
	} else {
		err = s.db.Raw(query, sekolahID).Scan(&pesertas).Error
	}
	if err != nil {
		return nil, fmt.Errorf("failed to query peserta: %w", err)
	}

	// Compute per-peserta distance and in-jalur ranking (only when a specific sekolah is known)
	if sekolahID != 0 && len(pesertas) > 0 {
		var sekolahCoords struct {
			Lat  *float64 `gorm:"column:lat"`
			Long *float64 `gorm:"column:long"`
		}
		_ = s.db.WithContext(ctx).Raw(
			"SELECT lat, `long` FROM ms_sekolah WHERE id = ? LIMIT 1", sekolahID,
		).Scan(&sekolahCoords)

		// Set context sekolah ke tiap peserta
		for i := range pesertas {
			pesertas[i].IDSekolahCurrent = sekolahID
		}

		// Panggil Ranking Service dengan filter Waterfall
		pesertas = computeDistanceAndRanking(ctx, s, pesertas, sekolahCoords.Lat, sekolahCoords.Long, jalurID)
	}

	return pesertas, nil
}

// GetPesertaDetail retrieves detailed peserta info (with sekolah authorization)
func (s *AdminSekolahService) GetPesertaDetail(ctx context.Context, pesertaID int, sekolahID int) (*models.PesertaWithBerkas, error) {
	// Step 2: Build dynamic query based on available columns
	operatorMode := sekolahID != 0

	namaPanggilanSelect := "'' as nama_panggilan"
	fotoSelect := "'' as foto"
	genderConfirmSelect := "0 as gender_confirm"
	ageSpecialCaseSelect := "0 as age_special_case"
	berasalDariTkSelect := "0 as berasal_dari_tk"
	asalTkSelect := "'' as asal_tk"
	kotaSelect := "'' as kota"
	provinsiSelect := "'' as provinsi"
	statusAyahSelect := "'hidup' as status_ayah"
	statusIbuSelect := "'hidup' as status_ibu"
	kurangMampuUrlSelect := "NULL as kurang_mampu_url"
	raportUrlSelect := "NULL as raport_url"
	sklUrlSelect := "NULL as skl_url"
	sertifikatPrestasiUrlSelect := "NULL as sertifikat_prestasi_url"
	academicSelectedSelect := "0 as academic_selected"
	nonAcademicSelectedSelect := "0 as non_academic_selected"
	raporBandSelect := "'' as rapor_band"
	prestasiItemsJSONSelect := "'' as prestasi_items_json"
	jenisPrestasiSelect := "'' as jenis_prestasi"
	kategoriPrestasiSelect := "'' as kategori_prestasi"
	kategoriTkaSelect := "'' as kategori_tka"

	if s.hasPesertaColumn("nama_panggilan") {
		namaPanggilanSelect = "COALESCE(p.nama_panggilan, '') as nama_panggilan"
	}
	if s.hasPesertaColumn("foto") {
		fotoSelect = "COALESCE(p.foto, '') as foto"
	}
	if s.hasPesertaColumn("gender_confirm") {
		genderConfirmSelect = "COALESCE(p.gender_confirm, 0) as gender_confirm"
	}
	if s.hasPesertaColumn("age_special_case") {
		ageSpecialCaseSelect = "p.age_special_case"
	}
	if s.hasPesertaColumn("berasal_dari_tk") {
		berasalDariTkSelect = "p.berasal_dari_tk"
	}
	if s.hasPesertaColumn("asal_tk") {
		asalTkSelect = "COALESCE(p.asal_tk, '') as asal_tk"
	}
	if s.hasPesertaColumn("kota") {
		kotaSelect = "COALESCE(p.kota, '') as kota"
	}
	if s.hasPesertaColumn("provinsi") {
		provinsiSelect = "COALESCE(p.provinsi, '') as provinsi"
	}
	if s.hasPesertaColumn("status_ayah") {
		statusAyahSelect = "COALESCE(p.status_ayah, 'hidup') as status_ayah"
	}
	if s.hasPesertaColumn("status_ibu") {
		statusIbuSelect = "COALESCE(p.status_ibu, 'hidup') as status_ibu"
	}
	if s.hasPesertaColumn("berkas_kurang_mampu") {
		kurangMampuUrlSelect = "p.berkas_kurang_mampu as kurang_mampu_url"
	}
	if s.hasPesertaColumn("berkas_raport") {
		raportUrlSelect = "p.berkas_raport as raport_url"
	}
	if s.hasPesertaColumn("berkas_skl") {
		sklUrlSelect = "p.berkas_skl as skl_url"
	}
	if s.hasPesertaColumn("berkas_sertifikat_prestasi") {
		sertifikatPrestasiUrlSelect = "p.berkas_sertifikat_prestasi as sertifikat_prestasi_url"
	}
	if s.hasPesertaColumn("academic_selected") {
		academicSelectedSelect = "COALESCE(p.academic_selected, 0) as academic_selected"
	}
	if s.hasPesertaColumn("non_academic_selected") {
		nonAcademicSelectedSelect = "COALESCE(p.non_academic_selected, 0) as non_academic_selected"
	}
	if s.hasPesertaColumn("rapor_band") {
		raporBandSelect = "COALESCE(p.rapor_band, '') as rapor_band"
	}
	if s.hasPesertaColumn("prestasi_items_json") {
		prestasiItemsJSONSelect = "COALESCE(p.prestasi_items_json, '') as prestasi_items_json"
	}
	if s.hasPesertaColumn("jenis_prestasi") {
		jenisPrestasiSelect = "COALESCE(p.jenis_prestasi, '') as jenis_prestasi"
	}
	if s.hasPesertaColumn("kategori_prestasi") {
		kategoriPrestasiSelect = "COALESCE(p.kategori_prestasi, '') as kategori_prestasi"
	}
	if s.hasPesertaColumn("kategori_tka") {
		kategoriTkaSelect = "COALESCE(p.kategori_tka, '') as kategori_tka"
	}
	emailSelect := "'' as email"
	if s.hasPesertaColumn("email") {
		emailSelect = "COALESCE(p.email, '') as email"
	}

	queryBase := fmt.Sprintf(`
		SELECT
			p.id,
			p.idps,
			CASE
				WHEN p.idsekolah1 = ? THEN 1
				WHEN p.idsekolah2 = ? THEN 2
				WHEN p.idsekolah3 = ? THEN 3
				ELSE 0
			END as pilihan_sekolah,
			COALESCE(p.no_pendaftaran, '') as no_pendaftaran,
			COALESCE(p.nama_lengkap, '') as nama,
			%s,
			COALESCE(p.nik, '') as nik,
			%s,
			COALESCE(p.nisn, '') as nisn,
			%s,
			COALESCE(p.jenis_kelamin, '') as jenis_kelamin,
			%s,
			%s,
			COALESCE(p.tempat_lahir, '') as tempat_lahir,
			COALESCE(CAST(p.tanggal_lahir AS CHAR), '') as tanggal_lahir,
			COALESCE(ma.nama_agama, '') as agama,
			COALESCE(p.alamat, '') as alamat,
			COALESCE(mj.nama_jalur, '') as jalur,
			COALESCE(s1.nama_sekolah, '') as sekolah_pilihan1,
			COALESCE(s2.nama_sekolah, '') as sekolah_pilihan2,
			COALESCE(s3.nama_sekolah, '') as sekolah_pilihan3,
			COALESCE(s1.nama_sekolah, '') as nama_sekolah1,
			COALESCE(s2.nama_sekolah, '') as nama_sekolah2,
			COALESCE(s3.nama_sekolah, '') as nama_sekolah3,
			p.idsekolah1,
			p.idsekolah2,
			p.idsekolah3,
			COALESCE(p.idagama, 0) as idagama,
			COALESCE(p.idkelurahan, 0) as idkelurahan,
			COALESCE(p.idjalur, 0) as idjalur,
			NULL as status_kelulusan,
			p.status_berkas,
			p.catatan_berkas,
			p.self_konfirmation as self_konfirmasi,
			p.complete_datadiri,
			p.complete_perwalian,
			p.complete_berkas,
			COALESCE(p.status_biodata, 'PENDING') as status_biodata,
			p.alasan_biodata,
			COALESCE(p.status_orang_tua, 'PENDING') as status_orang_tua,
			p.alasan_orang_tua,
			COALESCE(p.status_alamat, 'PENDING') as status_alamat,
			p.alasan_alamat,
			p.created_at,
			p.updated_at,
			COALESCE(mk.namekelurahan, '') as kelurahan,
			COALESCE(mk.nama_kecamatan, '') as kecamatan,
			COALESCE(p.asal_sekolah, '') as asal_sekolah,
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
			COALESCE(p.kip, '') as kip,
			COALESCE(p.pkh, '') as pkh,
			COALESCE(p.kurang_mampu, 0) as kurang_mampu,
			COALESCE(p.desil, 0) as desil,
			COALESCE(p.transportasi, 0) as idtransportasi,
			COALESCE(mtr.nama_transport, '') as transportasi,
			COALESCE(p.khusus, 0) as khusus,
			COALESCE(p.keterangan_khusus, '') as keterangan_khusus,
			p.berkas_kk as kk_url,
			p.berkas_akte as akte_url,
			p.berkas_kip as kip_url,
			p.berkas_pkh as pkh_url,
			%s,
			%s,
			%s,
			%s,
			COALESCE(au.full_name, '') as panitia_tag,
			COALESCE(au.full_name, '') as verified_by,
			COALESCE(p.lat, 0) as lat,
			COALESCE(p.long, 0) as "long",
			%s,
			%s,
			%s,
			%s,
			%s,
			%s,
			p.nilai_rapor_avg,
			p.skor_akademik,
			p.skor_non_akademik,
			p.skor_osis,
			p.skor_pramuka,
			p.skor_tka,
			p.total_skor_prestasi,
			%s,
			%s,
			%s,
			%s,
			p.tingkat_prestasi,
			p.jenis_juara,
			%s,
			%s,
			%s
		FROM ps_spmb p
		LEFT JOIN ms_agama ma ON p.idagama = ma.idagama
		LEFT JOIN ps_jalur pj ON pj.idps = p.idps AND pj.pilihan = 1
		LEFT JOIN ms_jalurspmb mj ON pj.idjalur = mj.idjalur
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
		LEFT JOIN ms_sekolah s3 ON p.idsekolah3 = s3.id
		LEFT JOIN ms_pekerjaan mpa ON p.pekerjaan_ayah = mpa.idpekerjaan
		LEFT JOIN ms_pendidikan mpda ON p.pendidikan_ayah = mpda.idpendidikan
		LEFT JOIN ms_pekerjaan mpi ON p.pekerjaan_ibu = mpi.idpekerjaan
		LEFT JOIN ms_pendidikan mpdi ON p.pendidikan_ibu = mpdi.idpendidikan
		LEFT JOIN ms_transport mtr ON p.transportasi = mtr.idtransport
		LEFT JOIN ms_kelurahan mk ON p.idkelurahan = mk.idkelurahan
		LEFT JOIN admin_users au ON p.verified_by_id = au.id
		WHERE (p.id = ? OR p.idps = ?)
	`, namaPanggilanSelect, fotoSelect, emailSelect, genderConfirmSelect, ageSpecialCaseSelect, berasalDariTkSelect, asalTkSelect, kotaSelect, provinsiSelect, statusAyahSelect, statusIbuSelect, kurangMampuUrlSelect, raportUrlSelect, sklUrlSelect, sertifikatPrestasiUrlSelect, academicSelectedSelect, nonAcademicSelectedSelect, raporBandSelect, prestasiItemsJSONSelect, jenisPrestasiSelect, kategoriPrestasiSelect, kategoriTkaSelect)

	var p models.PesertaWithBerkas
	var err error
	err = s.db.WithContext(ctx).Raw(queryBase, sekolahID, sekolahID, sekolahID, pesertaID, pesertaID).Scan(&p).Error

	if err != nil {
		return nil, fmt.Errorf("peserta not found: %w", err)
	}
	if p.ID == 0 {
		return nil, fmt.Errorf("peserta tidak ditemukan atau sekolah Anda bukan pilihan 1/2 peserta ini")
	}

	if operatorMode {
		allowed := false
		if p.IDSekolah1 != nil && *p.IDSekolah1 == sekolahID {
			allowed = true
		}
		if p.IDSekolah2 != nil && *p.IDSekolah2 == sekolahID {
			allowed = true
		}
		if !allowed {
			return nil, fmt.Errorf("peserta tidak ditemukan atau sekolah Anda bukan pilihan 1/2 peserta ini")
		}
	}

	if strings.TrimSpace(p.PrestasiItemsJSON) != "" {
		_ = json.Unmarshal([]byte(p.PrestasiItemsJSON), &p.PrestasiItems)
	}
	if docStatuses, err := s.pesertaRepo.GetPrestasiDocStatuses(ctx, p.IDPS); err == nil {
		p.PrestasiDocStatuses = docStatuses
	}

	// Fetch dynamic berkas â€” use idps (from ps_jalur/ps_peserta_berkas) not id
	var dynamicBerkas []models.PesertaBerkas
	berkasIDPS := p.IDPS
	if berkasIDPS == 0 {
		berkasIDPS = p.ID // fallback if idps not populated
	}
	s.db.WithContext(ctx).
		Preload("MasterBerkas").
		Where("idps = ?", berkasIDPS).
		Find(&dynamicBerkas)
	p.Berkas = dynamicBerkas

	// Calculate distance if coordinates available
	if p.Lat != 0 && p.Long != 0 {
		var school models.Sekolah
		targetSekolahID := sekolahID
		if targetSekolahID == 0 && p.IDSekolah1 != nil {
			targetSekolahID = *p.IDSekolah1
		}

		if targetSekolahID != 0 {
			if err := s.db.WithContext(ctx).Select("lat, `long`").First(&school, targetSekolahID).Error; err == nil && school.Lat != nil && school.Long != nil {
				dist := s.calculateDistance(p.Lat, p.Long, *school.Lat, *school.Long)
				p.JarakKm = dist
				p.JarakDisplay = fmt.Sprintf("%.2f Km", dist)
				p.SchoolLat = *school.Lat
				p.SchoolLong = *school.Long
			}
		}
	}

	return &p, nil
}

func (s *AdminSekolahService) calculateDistance(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371 // Earth radius in Km
	dLat := (lat2 - lat1) * math.Pi / 180
	dLon := (lon2 - lon1) * math.Pi / 180
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1*math.Pi/180)*math.Cos(lat2*math.Pi/180)*
			math.Sin(dLon/2)*math.Sin(dLon/2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	return R * c
}

// VerifyBerkas verifies peserta berkas (with sekolah authorization)
// Uses SELECT FOR UPDATE and optimistic locking to prevent race conditions
func (s *AdminSekolahService) VerifyBerkas(ctx context.Context, pesertaID int, sekolahID int, adminID int, actorRole string, req *models.VerifyBerkasRequest) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		operatorMode := sekolahID != 0
		hasPilihan3Column := s.hasPesertaColumn("idsekolah3")

		// Step 1: Get full peserta data including choice and jalur
		var p struct {
			ID                int     `gorm:"column:id"`
			IDPS              int     `gorm:"column:idps"`
			StatusBerkas      string  `gorm:"column:status_berkas"`
			Version           int     `gorm:"column:version"`
			IDSekolah1        *int    `gorm:"column:idsekolah1"`
			IDSekolah2        *int    `gorm:"column:idsekolah2"`
			IDSekolah3        *int    `gorm:"column:idsekolah3"`
			IDJalur           *int    `gorm:"column:idjalur"`
			NamaLengkap       string  `gorm:"column:nama_lengkap"`
			NoHP              *string `gorm:"column:no_hp"`
			CompleteDataDiri  int     `gorm:"column:complete_datadiri"`
			CompletePerwalian int     `gorm:"column:complete_perwalian"`
			CompleteBerkas    int     `gorm:"column:complete_berkas"`
			NIK               string  `gorm:"column:nik"`
			NoPendaftaran     string  `gorm:"column:no_pendaftaran"`
		}

		idSekolah3Select := "NULL AS idsekolah3"
		if hasPilihan3Column {
			idSekolah3Select = "p.idsekolah3"
		}

		err := tx.Raw(fmt.Sprintf(`
			SELECT p.id, p.idps, p.status_berkas, p.version, p.idsekolah1, p.idsekolah2, %s,
				   p.idjalur, p.nama_lengkap, p.no_hp,
				   p.complete_datadiri, p.complete_perwalian, p.complete_berkas,
				   p.nik, p.no_pendaftaran
			FROM ps_spmb p
			WHERE p.id = ?
			FOR UPDATE
		`, idSekolah3Select), pesertaID).Scan(&p).Error

		if err != nil {
			return fmt.Errorf("peserta tidak ditemukan atau sedang diproses: %w", err)
		}

		// Step 2: Determine target school and authorization
		if !operatorMode && sekolahID == 0 {
			_ = tx.Raw(`
				SELECT idsekolah
				FROM ps_jalur
				WHERE idps = ? AND status_spmb = 0
				ORDER BY pilihan ASC, id ASC
				LIMIT 1
			`, p.IDPS).Scan(&sekolahID)

			if sekolahID == 0 {
				if p.IDSekolah1 != nil && *p.IDSekolah1 > 0 {
					sekolahID = *p.IDSekolah1
				} else if p.IDSekolah2 != nil && *p.IDSekolah2 > 0 {
					sekolahID = *p.IDSekolah2
				}
			}
		}

		if sekolahID == 0 {
			return fmt.Errorf("sekolah target verifikasi tidak ditemukan")
		}

		// DEBUG LOGGING
		fmt.Printf("[DEBUG VERIFY] Admin Sekolah ID: %d | Peserta IDSekolah1: %v | Peserta IDSekolah2: %v\n",
			sekolahID,
			func() string {
				if p.IDSekolah1 != nil {
					return fmt.Sprintf("%d", *p.IDSekolah1)
				}
				return "nil"
			}(),
			func() string {
				if p.IDSekolah2 != nil {
					return fmt.Sprintf("%d", *p.IDSekolah2)
				}
				return "nil"
			}())

		choice := 1
		isSekolah1 := p.IDSekolah1 != nil && *p.IDSekolah1 == sekolahID
		isSekolah2 := p.IDSekolah2 != nil && *p.IDSekolah2 == sekolahID

		// Fallback: cek ps_jalur jika idsekolah1/2 di ps_spmb belum tersync
		if !isSekolah1 {
			var jalurPilihan1Count int64
			_ = tx.Raw(
				`SELECT COUNT(*) FROM ps_jalur WHERE idps = ? AND pilihan = 1 AND idsekolah = ?`,
				p.IDPS, sekolahID,
			).Scan(&jalurPilihan1Count)
			if jalurPilihan1Count > 0 {
				isSekolah1 = true
			}
		}
		if !isSekolah2 {
			var jalurPilihan2Count int64
			_ = tx.Raw(
				`SELECT COUNT(*) FROM ps_jalur WHERE idps = ? AND pilihan = 2 AND idsekolah = ?`,
				p.IDPS, sekolahID,
			).Scan(&jalurPilihan2Count)
			if jalurPilihan2Count > 0 {
				isSekolah2 = true
			}
		}

		if operatorMode {
			if !isSekolah1 {
				return fmt.Errorf("akses ditolak: verifikasi berkas hanya dapat dilakukan oleh sekolah pilihan 1")
			}
		} else if !isSekolah1 && !isSekolah2 {
			return fmt.Errorf("sekolah target tidak terdaftar pada pilihan aktif peserta")
		}

		if !isSekolah1 && isSekolah2 {
			choice = 2
		}

		finalStatus := strings.ToUpper(req.Status)
		switch finalStatus {
		case "APPROVED":
			finalStatus = "TERVERIFIKASI"
		case "REJECTED":
			finalStatus = "DITOLAK"
		}

		// D3: Validasi penetapan bertahap â€” pilihan 2 baru bisa ditetapkan LULUS (DITERIMA) setelah semua peserta pilihan 1 sudah diverifikasi
		if operatorMode && choice == 2 && finalStatus == "DITERIMA" {
			var pendingPilihan1Count int64
			tx.Raw(`
				SELECT COUNT(*) FROM ps_spmb p
				WHERE p.idsekolah1 = ?
				  AND p.self_konfirmation = 1
				  AND p.complete_berkas = 1
				  AND (UPPER(p.status_berkas) = 'PENDING' OR p.status_berkas IS NULL OR p.status_berkas = '')
			`, sekolahID).Scan(&pendingPilihan1Count)
			if pendingPilihan1Count > 0 {
				return fmt.Errorf("penetapan kelulusan pilihan 2 belum dapat dilakukan: masih ada %d peserta pilihan 1 yang menunggu verifikasi berkas", pendingPilihan1Count)
			}
		}

		// Operator sekolah diperbolehkan melakukan verifikasi berkas (TERVERIFIKASI/DITOLAK/REVISI).
		// Namun tetap tidak diperbolehkan melakukan penetapan kelulusan (DITERIMA).
		if strings.ToLower(actorRole) == "sekolah" && finalStatus == "DITERIMA" {
			return fmt.Errorf("akses ditolak: operator sekolah tidak diperbolehkan melakukan penetapan kelulusan (DITERIMA). Penetapan kelulusan hanya dapat dilakukan oleh Kepala Sekolah")
		}

		// Step 3: Validasi berkas sudah diupload oleh peserta
		// Jika complete_berkas = 0, artinya peserta belum upload berkas sama sekali
		// Admin tidak boleh melakukan aksi apapun (verifikasi/tolak/terima) sebelum berkas diupload
		if p.CompleteBerkas == 0 && finalStatus != "PENDING" {
			return fmt.Errorf("tidak dapat memproses: peserta belum mengupload berkas. Tunggu hingga peserta mengunggah semua dokumen yang diperlukan")
		}

		// Step 4: Check current status
		currStatus := strings.ToUpper(p.StatusBerkas)
		// Tidak bisa diproses ulang jika sudah final.
		if (currStatus == "DITERIMA" || currStatus == "DITOLAK") && finalStatus != "PENDING" {
			return fmt.Errorf("peserta sudah diproses dengan status: %s", p.StatusBerkas)
		}
		// Verifikasi berkas tidak boleh diulang (kecuali reset ke PENDING oleh admin).
		if currStatus == "TERVERIFIKASI" && finalStatus == "TERVERIFIKASI" {
			return fmt.Errorf("peserta sudah diproses dengan status: %s", p.StatusBerkas)
		}

		// Handle Verification (Verified) - Document verification only (School Level)
		if finalStatus == "TERVERIFIKASI" {
			if p.IDJalur == nil {
				return fmt.Errorf("peserta belum memilih jalur pendaftaran")
			}
			// Update status_spmb in ps_jalur to 3 (verified by school)
			tx.Exec(`UPDATE ps_jalur SET status_spmb = 3 WHERE idps = ? AND idsekolah = ?`, p.IDPS, sekolahID)
		}

		// Handle Acceptance (DITERIMA) - Processed by Dinas or Superadmin
		if finalStatus == "DITERIMA" {
			if p.IDJalur == nil {
				return fmt.Errorf("peserta belum memilih jalur pendaftaran")
			}

			// Check Quota
			_, errQuota := s.sekolahRepo.AtomicDecrementPathQuota(ctx, sekolahID, *p.IDJalur)
			if errQuota != nil {
				// Fallback logic for full quota
				if choice == 1 && p.IDSekolah2 != nil && *p.IDSekolah2 > 0 {
					newCatatan := "Kuota Pilihan 1 sudah penuh. Peserta otomatis dialihkan ke Pilihan 2."
					tx.Exec(`UPDATE ps_spmb SET status_berkas = 'PENDING', catatan_berkas = ?, updated_at = NOW() WHERE id = ?`, newCatatan, pesertaID)
					tx.Exec(`UPDATE ps_jalur SET status_spmb = 2 WHERE idps = ? AND idsekolah = ? AND pilihan = 1`, p.IDPS, *p.IDSekolah1)
					if s.notificationService != nil {
						go func() {
							ctxBg := context.Background()
							sName, _ := s.pesertaRepo.GetSekolahName(ctxBg, *p.IDSekolah1)
							sName2, _ := s.pesertaRepo.GetSekolahName(ctxBg, *p.IDSekolah2)
							waMsg := fmt.Sprintf("â„¹ï¸ *PENGUMUMAN*\n\nMohon maaf, kuota di sekolah pilihan 1 (*%s*) sudah penuh.\n\nSesuai juknis, pendaftaran *%s* otomatis dialihkan ke sekolah pilihan 2: *%s*.\n\nSilakan pantau status pendaftaran Anda secara berkala.", sName, p.NamaLengkap, sName2)
							s.notificationService.SendSimpleWhatsApp(ctxBg, *p.NoHP, waMsg, nil)
						}()
					}
					return nil
				}

				// Cek apakah pilihan 3 (system-assigned) diaktifkan
				var sysSettings models.SystemSetting
				enablePilihan3 := true
				if err := tx.First(&sysSettings).Error; err == nil {
					enablePilihan3 = sysSettings.EnablePilihan3
				}

				if !enablePilihan3 {
					reason := "Kuota pilihan sebelumnya penuh dan pilihan 3 tidak diaktifkan."
					tx.Exec(`UPDATE ps_spmb SET status_berkas = 'DITOLAK', catatan_berkas = ?, updated_at = NOW() WHERE id = ?`, reason, pesertaID)
					return fmt.Errorf("gagal: %s", reason)
				}

				var fullPeserta models.Peserta
				_ = tx.First(&fullPeserta, p.ID)
				var user models.User
				_ = tx.First(&user, p.IDPS)

				excludeIDs := []int{}
				if p.IDSekolah1 != nil && *p.IDSekolah1 > 0 {
					excludeIDs = append(excludeIDs, *p.IDSekolah1)
				}
				if p.IDSekolah2 != nil && *p.IDSekolah2 > 0 {
					excludeIDs = append(excludeIDs, *p.IDSekolah2)
				}
				if p.IDSekolah3 != nil && *p.IDSekolah3 > 0 {
					excludeIDs = append(excludeIDs, *p.IDSekolah3)
				}

				newChoice3, _ := s.assignSystemChoice(ctx, tx, p.ID, p.IDPS, user.Jenjang, *p.IDJalur, fullPeserta.IDKelurahan, excludeIDs)
				if newChoice3 == 0 {
					jalurName, _ := s.pesertaRepo.GetJalurName(ctx, *p.IDJalur)
					reason := "Kuota penuh di semua pilihan sekolah dan tidak ada sekolah pengganti yang masih tersedia."
					if isIrisanBasedJalur(jalurName) {
						reason = "Kuota penuh di semua pilihan sekolah dan tidak ada sekolah dalam cakupan kelurahan yang masih tersedia."
					}
					tx.Exec(`UPDATE ps_spmb SET status_berkas = 'DITOLAK', catatan_berkas = ?, updated_at = NOW() WHERE id = ?`, reason, pesertaID)
					return fmt.Errorf("gagal: %s", reason)
				}

				newCatatan := "Kuota pilihan sebelumnya penuh. Peserta dialihkan ke pilihan sistem internal."
				tx.Exec(`UPDATE ps_spmb SET status_berkas = 'PENDING', catatan_berkas = ?, updated_at = NOW() WHERE id = ?`, newCatatan, pesertaID)
				tx.Exec(`UPDATE ps_jalur SET status_spmb = 2 WHERE idps = ? AND idsekolah = ?`, p.IDPS, sekolahID)
				return nil
			}
			// Successfully accepted
			tx.Exec(`UPDATE ps_jalur SET status_spmb = 1 WHERE idps = ? AND idsekolah = ?`, p.IDPS, sekolahID)
		}

		// Handle Rejection
		if finalStatus == "DITOLAK" {
			// If they were previously accepted (quota was taken), increment quota back
			if currStatus == "DITERIMA" && p.IDJalur != nil {
				s.sekolahRepo.AtomicIncrementPathQuota(ctx, sekolahID, *p.IDJalur)
			}
			// Reset status in ps_jalur to 0 (allow reprocessing)
			tx.Exec(`UPDATE ps_jalur SET status_spmb = 0 WHERE idps = ? AND idsekolah = ?`, p.IDPS, sekolahID)
			// Reset self_konfirmation so they can fix data
			tx.Exec(`UPDATE ps_spmb SET self_konfirmation = 0 WHERE id = ?`, pesertaID)
		}

		// Handle REVISI â€“ specific documents need to be fixed and re-uploaded
		if finalStatus == "REVISI" {
			// Reset ps_jalur so the record can be re-processed after re-submission
			tx.Exec(`UPDATE ps_jalur SET status_spmb = 0 WHERE idps = ? AND idsekolah = ?`, p.IDPS, sekolahID)
			// Reset complete_berkas + self_konfirmation so peserta must re-upload and re-confirm
			tx.Exec(`UPDATE ps_spmb SET complete_berkas = 0, self_konfirmation = 0 WHERE id = ?`, pesertaID)
		}

		// Compute the catatan that will be persisted.
		// For REVISI, append the list of documents that need to be fixed.
		finalCatatan := req.Catatan
		if finalStatus == "REVISI" && len(req.DokumenRevisi) > 0 {
			dokumenList := strings.Join(req.DokumenRevisi, ", ")
			if req.Catatan != "" {
				finalCatatan = fmt.Sprintf("%s\nDokumen perlu diperbaiki: %s", req.Catatan, dokumenList)
			} else {
				finalCatatan = fmt.Sprintf("Dokumen perlu diperbaiki: %s", dokumenList)
			}
		}

		// Step 4: Final update to ps_spmb
		result := tx.Exec(`
			UPDATE ps_spmb
			SET status_berkas = ?,
				catatan_berkas = ?,
				verified_by_id = ?,
				updated_at = NOW(),
				version = version + 1
			WHERE id = ? AND version = ?
		`, finalStatus, finalCatatan, adminID, pesertaID, p.Version)

		if result.Error != nil {
			return result.Error
		}

		// Step 5: Send Notification asynchronously
		if s.notificationService != nil {
			go func() {
				ctxBg := context.Background()

				// Re-fetch parent info
				fullP, _ := s.pesertaRepo.FindByIDPS(ctxBg, p.IDPS)
				parentDetails := make(map[string]string)
				if fullP != nil {
					if fullP.NoHPAyah != nil {
						parentDetails["no_hp_ayah"] = *fullP.NoHPAyah
					}
					if fullP.NoHPIbu != nil {
						parentDetails["no_hp_ibu"] = *fullP.NoHPIbu
					}
				}

				nomorHP := ""
				if p.NoHP != nil {
					nomorHP = *p.NoHP
				}

				// Send App Notification
				title := "Pembaruan Berkas"
				content := fmt.Sprintf("Berkas pendaftaran Anda telah diperiksa. Status: %s", finalStatus)

				switch finalStatus {
				case "DITERIMA":
					title = "ðŸŽ‰ Selamat! Anda Diterima"
					content = "Pendaftaran Anda telah diverifikasi and dinyatakan DITERIMA. Silakan unduh bukti pendaftaran."
				case "TERVERIFIKASI":
					title = "âœ… Berkas Terverifikasi"
					content = "Berkas pendaftaran Anda telah diverifikasi oleh sekolah. Silakan menunggu pengumuman kelulusan."
				case "DITOLAK":
					title = "âŒ Berkas Perlu Perbaikan"
					content = fmt.Sprintf("Mohon maaf, berkas Anda ditolak. Catatan: %s. Silakan perbaiki data Anda.", req.Catatan)
				case "REVISI":
					title = "ðŸ“ Revisi Berkas Diperlukan"
					if len(req.DokumenRevisi) > 0 {
						content = fmt.Sprintf("Berkas Anda perlu direvisi. Dokumen: %s. Catatan: %s", strings.Join(req.DokumenRevisi, ", "), req.Catatan)
					} else {
						content = fmt.Sprintf("Berkas Anda perlu direvisi. Catatan: %s", req.Catatan)
					}
				}
				_ = s.notificationService.CreateAppNotification(ctxBg, p.IDPS, title, content, "pendaftaran")

				// If accepted, generate PDF and send congrats
				switch finalStatus {
				case "DITERIMA":
					pdfData, pdfName, errPDF := s.cetakService.GenerateBuktiRegistrasiPDF(ctxBg, p.IDPS)

					waMsg := fmt.Sprintf("ðŸŽ‰ *SELAMAT!*\n\nAnda dinyatakan *DITERIMA* di sekolah pilihan: *%d* melalui jalur *%d*.\n\nSilakan unduh bukti pendaftaran terlampir.", sekolahID, *p.IDJalur)
					// Try fetching names if possible for better message
					sName, _ := s.pesertaRepo.GetSekolahName(ctxBg, sekolahID)
					jName, _ := s.pesertaRepo.GetJalurName(ctxBg, *p.IDJalur)
					if sName != "" && jName != "" {
						waMsg = fmt.Sprintf("ðŸŽ‰ *SELAMAT!*\n\n*CONGRATULATIONS*\n*%s* dinyatakan *DITERIMA* di *%s* melalui *%s*.\n\nSilakan unduh bukti pendaftaran terlampir.", p.NamaLengkap, sName, jName)
					}

					if errPDF == nil {
						s.notificationService.SendRegistrationProgressNotification(ctxBg, "", nomorHP, p.NamaLengkap, p.NIK, "DITERIMA", "", "", pdfData, pdfName, parentDetails)
					} else {
						s.notificationService.SendSimpleWhatsApp(ctxBg, nomorHP, waMsg, parentDetails)
					}
				case "TERVERIFIKASI":
					sName, _ := s.pesertaRepo.GetSekolahName(ctxBg, sekolahID)
					waMsg := fmt.Sprintf("âœ… *BERKAS TERVERIFIKASI*\n\nHalo *%s*,\n\nBerkas pendaftaran Anda telah dinyatakan *LENGKAP & TERVERIFIKASI* oleh *%s*.\n\nTahap selanjutnya adalah menunggu pengumuman hasil seleksi sesuai jadwal yang ditentukan. Silakan pantau status pendaftaran Anda melalui aplikasi atau website secara berkala.\n\nTerima kasih.", p.NamaLengkap, sName)
					s.notificationService.SendSimpleWhatsApp(ctxBg, nomorHP, waMsg, parentDetails)
				case "DITOLAK":
					waMsg := fmt.Sprintf("âŒ *PEMBERITAHUAN PERBAIKAN BERKAS*\n\nMohon maaf *%s*,\n\nBerkas pendaftaran Anda memerlukan perbaikan.\n\n*Alasan Penolakan/Catatan:* %s\n\n*Tindakan:* Silakan login kembali ke aplikasi/website SPMB untuk memperbaiki data atau mengunggah ulang dokumen yang diminta agar dapat diproses kembali.\n\nSegera lakukan perbaikan sebelum batas waktu pendaftaran berakhir.", p.NamaLengkap, req.Catatan)
					s.notificationService.SendSimpleWhatsApp(ctxBg, nomorHP, waMsg, parentDetails)
				case "REVISI":
					dokumenStr := ""
					if len(req.DokumenRevisi) > 0 {
						dokumenStr = "\n\n*Dokumen yang perlu diperbaiki:*"
						for _, d := range req.DokumenRevisi {
							dokumenStr += fmt.Sprintf("\nâ€¢ %s", d)
						}
					}
					sName, _ := s.pesertaRepo.GetSekolahName(ctxBg, sekolahID)
					waMsg := fmt.Sprintf("ðŸ“ *PEMBERITAHUAN REVISI BERKAS*\n\nHalo *%s*,%s\n\n*Catatan dari %s:*\n%s\n\n*Tindakan yang diperlukan:* Silakan login kembali ke aplikasi/website SPMB untuk mengunggah ulang dokumen yang diminta, lalu lakukan konfirmasi ulang agar berkas Anda dapat diproses kembali.\n\nSegera lakukan perbaikan sebelum batas waktu pendaftaran berakhir.", p.NamaLengkap, dokumenStr, sName, req.Catatan)
					s.notificationService.SendSimpleWhatsApp(ctxBg, nomorHP, waMsg, parentDetails)
				}
			}()
		}

		return nil
	})
}

// GetSekolahStatistics retrieves statistics for a sekolah
func (s *AdminSekolahService) GetSekolahStatistics(ctx context.Context, sekolahID int) (*models.SekolahStat, error) {
	var stat models.SekolahStat

	// Use a temporary struct for initial scan to avoid GORM relationship scanning issues
	var basicInfo struct {
		SekolahID   int
		NamaSekolah string
		Kuota       int
	}

	// Get sekolah info with calculated kuota
	err := s.db.WithContext(ctx).Raw(`
		SELECT
			id as sekolah_id,
			nama_sekolah,
			COALESCE(total_quota, 0) as kuota
		FROM ms_sekolah
		WHERE id = ?
	`, sekolahID).Scan(&basicInfo).Error
	if err != nil {
		return nil, fmt.Errorf("failed to check sekolah: %w", err)
	}

	stat.SekolahID = basicInfo.SekolahID
	stat.NamaSekolah = basicInfo.NamaSekolah
	stat.Kuota = basicInfo.Kuota

	if stat.SekolahID == 0 {
		// Return empty stats instead of error to prevent UI crash if school deleted
		return &models.SekolahStat{
			SekolahID:   sekolahID,
			NamaSekolah: "Sekolah Tidak Ditemukan",
		}, nil
	}

	// Get statistics from ps_spmb
	var stats struct {
		TotalPendaftar    int
		PendingVerifikasi int
		Diterima          int
		Ditolak           int
	}

	err = s.db.WithContext(ctx).Raw(`
		SELECT
			COUNT(DISTINCT CASE WHEN p.idsekolah1 = ? THEN p.id END) as total_pendaftar,
			COUNT(DISTINCT CASE WHEN p.idsekolah1 = ? AND (UPPER(p.status_berkas) = 'PENDING' OR UPPER(p.status_berkas) = 'REVISI' OR p.status_berkas IS NULL OR p.status_berkas = '') THEN p.id END) as pending_verifikasi,
			COUNT(DISTINCT CASE WHEN p.idsekolah1 = ? AND (UPPER(p.status_berkas) = 'DITERIMA' OR UPPER(p.status_berkas) = 'APPROVED') THEN p.id END) as diterima,
			COUNT(DISTINCT CASE WHEN p.idsekolah1 = ? AND (UPPER(p.status_berkas) = 'DITOLAK' OR UPPER(p.status_berkas) = 'REJECTED') THEN p.id END) as ditolak
		FROM ps_spmb p
		WHERE (p.self_konfirmation = 1 OR UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED'))
	`, sekolahID, sekolahID, sekolahID, sekolahID,
	).Scan(&stats).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get statistics: %w", err)
	}

	stat.TotalPendaftar = stats.TotalPendaftar
	stat.PendingVerifikasi = stats.PendingVerifikasi
	stat.Diterima = stats.Diterima
	stat.Ditolak = stats.Ditolak

	// Calculate remaining quota
	stat.SisaKuota = stat.Kuota - stat.Diterima

	// Get Jalur Quotas breakdown with actual per-jalur pendaftar counts
	var jalurQuotas []models.SekolahPathQuota
	err = s.db.WithContext(ctx).Raw(`
		SELECT
			sk.idjalur,
			j.nama_jalur,
			sk.kuota,
			sk.terisi,
			COUNT(DISTINCT p.id) as total_pendaftar,
			COUNT(DISTINCT CASE WHEN UPPER(p.status_berkas) IN ('DITERIMA','APPROVED') THEN p.id END) as diterima,
			COUNT(DISTINCT CASE WHEN UPPER(p.status_berkas) IN ('DITOLAK','REJECTED') THEN p.id END) as ditolak,
			COUNT(DISTINCT CASE WHEN (UPPER(p.status_berkas) = 'PENDING' OR UPPER(p.status_berkas) = 'REVISI' OR p.status_berkas IS NULL OR p.status_berkas = '') THEN p.id END) as pending
		FROM ms_sekolah_kuota sk
		JOIN ms_jalurspmb j ON sk.idjalur = j.idjalur
		LEFT JOIN ps_jalur pj ON pj.idjalur = sk.idjalur AND pj.pilihan = 1
		LEFT JOIN ps_spmb p ON p.idps = pj.idps
			AND p.idsekolah1 = sk.idsekolah
			AND (p.self_konfirmation = 1 OR UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED'))
		WHERE sk.idsekolah = ?
		GROUP BY sk.idjalur, j.nama_jalur, sk.kuota, sk.terisi
	`, sekolahID).Scan(&jalurQuotas).Error
	if err == nil && len(jalurQuotas) > 0 {
		stat.JalurQuotas = jalurQuotas
	}

	// Get Recent Registrations
	var recent []models.RecentRegistration
	err = s.db.WithContext(ctx).Raw(`
		SELECT
			p.id,
			p.no_pendaftaran as nomor,
			p.nama_lengkap as nama,
			mj.nama_jalur as jalur,
			CASE
				WHEN UPPER(p.status_berkas) IN ('DITERIMA') THEN 'DITERIMA'
				WHEN UPPER(p.status_berkas) IN ('TERVERIFIKASI', 'APPROVED') THEN 'TERVERIFIKASI'
				WHEN UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED') THEN 'DITOLAK'
				WHEN UPPER(p.status_berkas) = 'REVISI' THEN 'REVISI'
				ELSE COALESCE(UPPER(p.status_berkas), 'PENDING')
			END as status,
			p.created_at
		FROM ps_spmb p
		LEFT JOIN ps_jalur pj ON p.idps = pj.idps AND pj.pilihan = 1
		LEFT JOIN ms_jalurspmb mj ON pj.idjalur = mj.idjalur
		WHERE p.idsekolah1 = ? AND (p.self_konfirmation = 1 OR UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED', 'REVISI'))
		ORDER BY p.created_at DESC
		LIMIT 5
	`, sekolahID).Scan(&recent).Error
	if err == nil {
		stat.RecentRegistrations = recent
	}

	return &stat, nil
}

// GetVerifiedPeserta retrieves list of verified peserta (DITERIMA or DITOLAK)
func (s *AdminSekolahService) GetVerifiedPeserta(ctx context.Context, sekolahID int, filter string) ([]models.PesertaWithBerkas, error) {
	var pesertas []models.PesertaWithBerkas

	query := `
		SELECT
			p.id,
			1 as pilihan_sekolah,
			COALESCE(p.no_pendaftaran, '') as no_pendaftaran,
			COALESCE(p.nama_lengkap, '') as nama,
			COALESCE(p.nik, '') as nik,
			COALESCE(p.jenis_kelamin, '') as jenis_kelamin,
			COALESCE(p.tempat_lahir, '') as tempat_lahir,
			COALESCE(CAST(p.tanggal_lahir AS CHAR), '') as tanggal_lahir,
			COALESCE(ma.nama_agama, '') as agama,
			COALESCE(p.alamat, '') as alamat,
			COALESCE(mj.nama_jalur, '') as jalur,
			COALESCE(s1.nama_sekolah, '') as sekolah_pilihan1,
			COALESCE(s2.nama_sekolah, '') as sekolah_pilihan2,
			NULL as status_kelulusan,
			CASE
				WHEN UPPER(p.status_berkas) = 'DITERIMA' THEN 'DITERIMA'
				WHEN UPPER(p.status_berkas) IN ('TERVERIFIKASI', 'APPROVED') THEN 'TERVERIFIKASI'
				WHEN UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED') THEN 'DITOLAK'
				ELSE COALESCE(UPPER(p.status_berkas), 'PENDING')
			END as status_berkas,
			p.catatan_berkas,
			p.self_konfirmation as self_konfirmasi,
			p.complete_datadiri,
			p.complete_perwalian,
			p.complete_berkas,
			p.updated_at,
			p.created_at,
			COALESCE(au.full_name, 'System') as verified_by,
			NULL as kk_url,
			NULL as akte_url,
			NULL as kip_url,
			NULL as pkh_url,
			COALESCE(au.full_name, 'System') as panitia_tag,
			TIMESTAMPDIFF(HOUR, p.created_at, NOW()) as page_view,
			p.lat AS peserta_lat,
			p.long AS peserta_long,
			COALESCE(mk.namekelurahan, '') as kelurahan,
			COALESCE(mk.nama_kecamatan, '') as kecamatan
		FROM ps_spmb p
		LEFT JOIN ms_agama ma ON p.idagama = ma.idagama
		LEFT JOIN ps_jalur pj ON pj.idps = p.idps AND pj.pilihan = 1
		LEFT JOIN ms_jalurspmb mj ON pj.idjalur = mj.idjalur
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
		LEFT JOIN ms_sekolah s3 ON p.idsekolah3 = s3.id
		LEFT JOIN ms_kelurahan mk ON p.idkelurahan = mk.idkelurahan
		LEFT JOIN admin_users au ON p.verified_by_id = au.id
		WHERE p.idsekolah1 = ?
			AND (p.self_konfirmation = 1 OR UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED'))
		`

	switch filter {
	case "DITERIMA":
		query += " AND (UPPER(p.status_berkas) = 'DITERIMA')"
	case "TERVERIFIKASI":
		query += " AND (UPPER(p.status_berkas) = 'TERVERIFIKASI' OR UPPER(p.status_berkas) = 'APPROVED')"
	case "DIPROSES":
		query += " AND (UPPER(p.status_berkas) IN ('DITERIMA', 'TERVERIFIKASI', 'REVISI', 'APPROVED'))"
	case "DITOLAK":
		query += " AND (UPPER(p.status_berkas) = 'DITOLAK' OR UPPER(p.status_berkas) = 'REJECTED')"
	case "REVISI":
		query += " AND UPPER(p.status_berkas) = 'REVISI'"
	default:
		// Default tetap menampilkan semua status yang sudah diproses.
		query += " AND (UPPER(p.status_berkas) IN ('DITERIMA', 'TERVERIFIKASI', 'DITOLAK', 'REVISI', 'APPROVED', 'REJECTED'))"
	}

	query += `
		ORDER BY
			CASE
				WHEN UPPER(p.status_berkas) IN ('DITERIMA', 'APPROVED') THEN 1
				WHEN UPPER(p.status_berkas) IN ('TERVERIFIKASI', 'APPROVED') THEN 2
				WHEN UPPER(p.status_berkas) = 'REVISI' THEN 3
				WHEN UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED') THEN 4
			END,
			p.updated_at DESC
		`

	var err error
	if sekolahID == 0 {
		queryAll := `
			SELECT
				p.id,
				0 as pilihan_sekolah,
				COALESCE(p.no_pendaftaran, '') as no_pendaftaran,
				COALESCE(p.nama_lengkap, '') as nama,
				COALESCE(p.nik, '') as nik,
				COALESCE(p.jenis_kelamin, '') as jenis_kelamin,
				COALESCE(p.tempat_lahir, '') as tempat_lahir,
				COALESCE(CAST(p.tanggal_lahir AS CHAR), '') as tanggal_lahir,
				COALESCE(ma.nama_agama, '') as agama,
				COALESCE(p.alamat, '') as alamat,
				COALESCE(mj.nama_jalur, '') as jalur,
				COALESCE(s1.nama_sekolah, '') as sekolah_pilihan1,
				COALESCE(s2.nama_sekolah, '') as sekolah_pilihan2,
				NULL as status_kelulusan,
				CASE
					WHEN UPPER(p.status_berkas) = 'DITERIMA' THEN 'DITERIMA'
					WHEN UPPER(p.status_berkas) IN ('TERVERIFIKASI', 'APPROVED') THEN 'TERVERIFIKASI'
					WHEN UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED') THEN 'DITOLAK'
					ELSE COALESCE(UPPER(p.status_berkas), 'PENDING')
				END as status_berkas,
				p.catatan_berkas,
				p.self_konfirmation as self_konfirmasi,
				p.complete_datadiri,
				p.complete_perwalian,
				p.complete_berkas,
				p.updated_at,
				p.created_at,
				COALESCE(au.full_name, 'System') as verified_by,
				NULL as kk_url,
				NULL as akte_url,
				NULL as kip_url,
				NULL as pkh_url,
				COALESCE(au.full_name, 'System') as panitia_tag,
				TIMESTAMPDIFF(HOUR, p.created_at, NOW()) as page_view,
				p.lat AS peserta_lat,
				p.long AS peserta_long,
				COALESCE(mk.namekelurahan, '') as kelurahan,
				COALESCE(mk.nama_kecamatan, '') as kecamatan
			FROM ps_spmb p
			LEFT JOIN ms_agama ma ON p.idagama = ma.idagama
			LEFT JOIN ps_jalur pj ON pj.idps = p.idps AND pj.pilihan = 1
			LEFT JOIN ms_jalurspmb mj ON pj.idjalur = mj.idjalur
			LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
			LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
			LEFT JOIN ms_kelurahan mk ON p.idkelurahan = mk.idkelurahan
			LEFT JOIN admin_users au ON p.verified_by_id = au.id
			WHERE (p.self_konfirmation = 1 OR UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED'))
			`

		switch filter {
		case "DITERIMA":
			queryAll += " AND (UPPER(p.status_berkas) = 'DITERIMA')"
		case "TERVERIFIKASI":
			queryAll += " AND (UPPER(p.status_berkas) = 'TERVERIFIKASI' OR UPPER(p.status_berkas) = 'APPROVED')"
		case "DIPROSES":
			queryAll += " AND (UPPER(p.status_berkas) IN ('DITERIMA', 'TERVERIFIKASI', 'REVISI', 'APPROVED'))"
		case "DITOLAK":
			queryAll += " AND (UPPER(p.status_berkas) = 'DITOLAK' OR UPPER(p.status_berkas) = 'REJECTED')"
		case "REVISI":
			queryAll += " AND UPPER(p.status_berkas) = 'REVISI'"
		default:
			queryAll += " AND (UPPER(p.status_berkas) IN ('DITERIMA', 'TERVERIFIKASI', 'DITOLAK', 'REVISI', 'APPROVED', 'REJECTED'))"
		}

		queryAll += `
			ORDER BY
				CASE
					WHEN UPPER(p.status_berkas) IN ('DITERIMA', 'APPROVED') THEN 1
					WHEN UPPER(p.status_berkas) IN ('TERVERIFIKASI', 'APPROVED') THEN 2
					WHEN UPPER(p.status_berkas) = 'REVISI' THEN 3
					WHEN UPPER(p.status_berkas) IN ('DITOLAK', 'REJECTED') THEN 4
				END,
				p.updated_at DESC
			`
		err = s.db.WithContext(ctx).Raw(queryAll).Scan(&pesertas).Error
	} else {
		// Query ini hanya memakai satu placeholder untuk id sekolah.
		err = s.db.WithContext(ctx).Raw(query, sekolahID).Scan(&pesertas).Error
	}
	if err != nil {
		return nil, fmt.Errorf("failed to query verified peserta: %w", err)
	}

	for i := range pesertas {
		pesertas[i].PilihanSekolah = 1
		pesertas[i].SekolahPilihan2 = ""
		pesertas[i].NamaSekolah2 = ""
		pesertas[i].IDSekolah2 = nil
	}

	// Calculate distance for each peserta if school coordinates are available
	if sekolahID != 0 && len(pesertas) > 0 {
		var sekolahCoords struct {
			Lat  *float64 `gorm:"column:lat"`
			Long *float64 `gorm:"column:long"`
		}
		if err := s.db.WithContext(ctx).Raw("SELECT lat, `long` FROM ms_sekolah WHERE id = ?", sekolahID).Scan(&sekolahCoords).Error; err == nil {
			if sekolahCoords.Lat != nil && sekolahCoords.Long != nil {
				for i := range pesertas {
					if pesertas[i].PesertaLat != nil && pesertas[i].PesertaLong != nil {
						dist := calculateDistance(
							*sekolahCoords.Lat, *sekolahCoords.Long,
							*pesertas[i].PesertaLat, *pesertas[i].PesertaLong,
						)
						pesertas[i].Distance = &dist
						pesertas[i].JarakDisplay = fmt.Sprintf("%.2f km", dist)
					} else {
						pesertas[i].JarakDisplay = "-"
					}
				}
			}
		}
	}

	return pesertas, nil
}

// GetMySekolah gets current sekolah data for admin sekolah
func (s *AdminSekolahService) GetMySekolah(ctx context.Context, sekolahID int) (*models.Sekolah, error) {
	if sekolahID == 0 {
		return nil, fmt.Errorf("ID sekolah tidak valid (0)")
	}
	var sekolah models.Sekolah
	err := s.db.WithContext(ctx).Table("ms_sekolah").
		Select("ms_sekolah.*, ms_kelurahan.nama_kecamatan as kecamatan").
		Joins("LEFT JOIN ms_kelurahan ON ms_sekolah.idkelurahan = ms_kelurahan.idkelurahan").
		Where("ms_sekolah.id = ?", sekolahID).First(&sekolah).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("sekolah dengan ID %d tidak ditemukan dalam database", sekolahID)
		}
		return nil, err
	}

	// Fetch dynamic quotas
	var jalurQuotas []models.SekolahPathQuota
	err = s.db.WithContext(ctx).Raw(`
		SELECT
			sk.idjalur,
			j.nama_jalur,
			sk.kuota,
			sk.terisi
		FROM ms_sekolah_kuota sk
		JOIN ms_jalurspmb j ON sk.idjalur = j.idjalur
		WHERE sk.idsekolah = ?
	`, sekolahID).Scan(&jalurQuotas).Error
	if err == nil {
		sekolah.JalurQuotas = jalurQuotas
	}

	return &sekolah, nil
}

// UpdateMySekolah updates current sekolah data and its quotas
func (s *AdminSekolahService) UpdateMySekolah(ctx context.Context, sekolahID int, sekolah *models.Sekolah) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Prepare updates map to handle zero values (like total_quota = 0) correctly
		updates := map[string]interface{}{
			"npsn":         sekolah.NPSN,
			"nama_sekolah": sekolah.NamaSekolah,
			"jenjang":      sekolah.Jenjang,
			"alamat":       sekolah.Alamat,
			"idkelurahan":  sekolah.IDKelurahan,
			"no_telp":      sekolah.NoTelp,
			"website":      sekolah.Website,
			"lat":          sekolah.Lat,
			"long":         sekolah.Long,
			"total_quota":  sekolah.TotalQuota,
			"photos":       sekolah.Photos,
			"irisan":       sekolah.Irisan,
			"updated_at":   time.Now(),
		}

		// Update main sekolah data
		if err := tx.Table("ms_sekolah").Where("id = ?", sekolahID).Updates(updates).Error; err != nil {
			return err
		}

		// Update dynamic quotas if provided
		if len(sekolah.JalurQuotas) > 0 {
			for _, jq := range sekolah.JalurQuotas {
				// Use UPSERT style or just check existence
				var count int64
				tx.Table("ms_sekolah_kuota").Where("idsekolah = ? AND idjalur = ?", sekolahID, jq.IDJalur).Count(&count)
				if count > 0 {
					if err := tx.Exec(`
						UPDATE ms_sekolah_kuota
						SET kuota = ?, updated_at = NOW()
						WHERE idsekolah = ? AND idjalur = ?
					`, jq.Kuota, sekolahID, jq.IDJalur).Error; err != nil {
						return err
					}
				} else {
					if err := tx.Exec(`
						INSERT INTO ms_sekolah_kuota (idsekolah, idjalur, kuota, terisi, created_at, updated_at)
						VALUES (?, ?, ?, 0, NOW(), NOW())
					`, sekolahID, jq.IDJalur, jq.Kuota).Error; err != nil {
						return err
					}
				}
			}
		}

		return nil
	})
}

// SyncSchoolQuotas calculates per-path quotas for a school based on its total capacity.
// It uses percentage (kuota field) from ms_jalurspmb to distribute the school's total_quota.
func (s *AdminSekolahService) SyncSchoolQuotas(ctx context.Context, sekolahID int) error {
	var sekolah models.Sekolah
	if err := s.db.WithContext(ctx).Table("ms_sekolah").Where("id = ?", sekolahID).First(&sekolah).Error; err != nil {
		return err
	}

	var jalurs []models.JalurSPMB
	if err := s.db.WithContext(ctx).Where("jenjang = ? AND status = 1", sekolah.Jenjang).Find(&jalurs).Error; err != nil {
		return err
	}

	if len(jalurs) == 0 {
		return nil
	}

	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		for _, j := range jalurs {
			// j.Kuota is the percentage (e.g., 70 for 70%)
			calculatedQuota := (sekolah.TotalQuota * j.Kuota) / 100

			var count int64
			tx.Table("ms_sekolah_kuota").Where("idsekolah = ? AND idjalur = ?", sekolahID, j.ID).Count(&count)

			if count > 0 {
				tx.Exec(`UPDATE ms_sekolah_kuota SET kuota = ?, updated_at = NOW() WHERE idsekolah = ? AND idjalur = ?`,
					calculatedQuota, sekolahID, j.ID)
			} else {
				// Calculate actual terisi (number of accepted peserta) for this school & jalur
				var actualTerisi int64
				tx.Raw(`
					SELECT COUNT(DISTINCT p.id)
					FROM ps_spmb p
					INNER JOIN ps_jalur pj ON p.idps = pj.idps AND pj.idjalur = ?
					WHERE p.idsekolah1 = ? AND UPPER(p.status_berkas) IN ('DITERIMA', 'APPROVED')
				`, j.ID, sekolahID).Scan(&actualTerisi)

				tx.Exec(`INSERT INTO ms_sekolah_kuota (idsekolah, idjalur, kuota, terisi, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())`,
					sekolahID, j.ID, calculatedQuota, actualTerisi)
			}
		}
		return nil
	})
}

// CreateOperatorRequest for kepala sekolah to create operator
type CreateOperatorRequest struct {
	Username string `json:"username" binding:"required,min=3,max=50"`
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=6"`
	FullName string `json:"full_name" binding:"required"`
	Phone    string `json:"phone"`
}

// UpdateOperatorRequest allows kepala sekolah to update operator details
type UpdateOperatorRequest struct {
	Username string `json:"username"`
	Email    string `json:"email"`
	FullName string `json:"full_name"`
	Phone    string `json:"phone"`
	Password string `json:"password"`
	IsActive *bool  `json:"is_active"`
}

// GetPesertaByJalur returns peserta list for a sekolah filtered by jalur
func (s *AdminSekolahService) GetPesertaByJalur(ctx context.Context, sekolahID int, jalurID int) ([]models.PesertaWithBerkas, error) {
	var pesertas []models.PesertaWithBerkas
	query := `
		SELECT
			p.id,
			1 as pilihan_sekolah,
			COALESCE(p.no_pendaftaran, '') as no_pendaftaran,
			COALESCE(p.nama_lengkap, '') as nama,
			COALESCE(p.nik, '') as nik,
			COALESCE(p.jenis_kelamin, '') as jenis_kelamin,
			COALESCE(p.tempat_lahir, '') as tempat_lahir,
			COALESCE(CAST(p.tanggal_lahir AS CHAR), '') as tanggal_lahir,
			COALESCE(ma.nama_agama, '') as agama,
			COALESCE(p.alamat, '') as alamat,
			COALESCE(mj.nama_jalur, '') as jalur,
			COALESCE(s1.nama_sekolah, '') as sekolah_pilihan1,
			COALESCE(s2.nama_sekolah, '') as sekolah_pilihan2,
			NULL as status_kelulusan,
			p.status_berkas,
			p.catatan_berkas,
			p.self_konfirmation as self_konfirmasi,
			p.complete_datadiri,
			p.complete_perwalian,
			p.complete_berkas,
			p.created_at,
			NULL as kk_url,
			NULL as akte_url,
			NULL as kip_url,
			NULL as pkh_url,
			COALESCE(au.full_name, '') as panitia_tag,
			TIMESTAMPDIFF(HOUR, p.created_at, NOW()) as page_view,
			p.lat AS peserta_lat,
			p.long AS peserta_long,
			COALESCE(mk.namekelurahan, '') as kelurahan,
			COALESCE(mk.nama_kecamatan, '') as kecamatan,
			p.nilai_rapor_avg,
			p.skor_akademik,
			p.skor_non_akademik,
			p.total_skor_prestasi,
			p.tingkat_prestasi,
			p.jenis_juara,
			p.updated_at
		FROM ps_spmb p
		LEFT JOIN ms_agama ma ON p.idagama = ma.idagama
		INNER JOIN ps_jalur pj ON pj.idps = p.idps AND pj.pilihan = 1 AND pj.idjalur = ?
		LEFT JOIN ms_jalurspmb mj ON pj.idjalur = mj.idjalur
		LEFT JOIN ms_sekolah s1 ON p.idsekolah1 = s1.id
		LEFT JOIN ms_sekolah s2 ON p.idsekolah2 = s2.id
		LEFT JOIN ms_kelurahan mk ON p.idkelurahan = mk.idkelurahan
		LEFT JOIN admin_users au ON p.verified_by_id = au.id
		WHERE p.idsekolah1 = ?
			AND p.self_konfirmation = 1
		ORDER BY p.created_at DESC
	`
	err := s.db.WithContext(ctx).Raw(query, jalurID, sekolahID).Scan(&pesertas).Error

	// Compute distance if sekolah coordinates are available
	if sekolahID != 0 && len(pesertas) > 0 {
		var sekolahCoords struct {
			Lat  *float64 `gorm:"column:lat"`
			Long *float64 `gorm:"column:long"`
		}
		_ = s.db.WithContext(ctx).Raw(
			"SELECT lat, `long` FROM ms_sekolah WHERE id = ? LIMIT 1", sekolahID,
		).Scan(&sekolahCoords)

		if sekolahCoords.Lat != nil && sekolahCoords.Long != nil {
			for i := range pesertas {
				if pesertas[i].PesertaLat != nil && pesertas[i].PesertaLong != nil {
					dist := calculateDistance(
						*sekolahCoords.Lat, *sekolahCoords.Long,
						*pesertas[i].PesertaLat, *pesertas[i].PesertaLong,
					)
					pesertas[i].Distance = &dist
				}
			}
		}
	}

	return pesertas, err
}

// UpdatePeserta updates peserta profile/berkas for the owning sekolah.
func (s *AdminSekolahService) UpdatePeserta(ctx context.Context, pesertaID int, sekolahID int, req *models.UpdatePesertaRequest) error {
	if req == nil {
		return fmt.Errorf("request update peserta kosong")
	}
	if req.Desil < 0 || req.Desil > 5 {
		return fmt.Errorf("desil DTSEN harus berada pada rentang 1 sampai 5")
	}
	if req.KurangMampu == 1 && req.Desil == 0 {
		return fmt.Errorf("desil DTSEN wajib dipilih untuk peserta afirmasi")
	}

	updates := map[string]interface{}{
		"updated_at": time.Now(),
	}

	if req.FullName != "" {
		updates["nama_lengkap"] = req.FullName
	}
	if req.NamaPanggilan != "" {
		updates["nama_panggilan"] = req.NamaPanggilan
	}
	if req.Phone != "" {
		updates["no_hp"] = normalizePhoneNumber(req.Phone)
	}
	if req.Email != "" {
		updates["email"] = req.Email
	}
	if req.Address != "" {
		updates["alamat"] = req.Address
	}
	if req.TempatLahir != "" {
		updates["tempat_lahir"] = req.TempatLahir
	}
	if req.TanggalLahir != "" {
		updates["tanggal_lahir"] = req.TanggalLahir
	}
	if req.JenisKelamin != "" {
		updates["jenis_kelamin"] = req.JenisKelamin
	}
	if req.NISN != "" {
		updates["nisn"] = req.NISN
	}
	if req.IDAgama > 0 {
		updates["idagama"] = req.IDAgama
	}
	if req.IDKelurahan > 0 {
		updates["idkelurahan"] = req.IDKelurahan
	}
	if req.Lat != 0 {
		updates["lat"] = req.Lat
	}
	if req.Long != 0 {
		updates["long"] = req.Long
	}
	if req.AsalSekolah != "" {
		updates["asal_sekolah"] = req.AsalSekolah
	}

	updates["kurang_mampu"] = req.KurangMampu
	updates["desil"] = req.Desil
	updates["khusus"] = req.Khusus
	if req.KeteranganKhusus != "" {
		updates["keterangan_khusus"] = req.KeteranganKhusus
	}
	if req.KIP != "" {
		updates["kip"] = req.KIP
	}
	if req.PKH != "" {
		updates["pkh"] = req.PKH
	}
	if req.Transportasi > 0 {
		updates["transportasi"] = req.Transportasi
	}

	if req.NamaAyah != "" {
		updates["nama_ayah"] = req.NamaAyah
	}
	if req.NIKAyah != "" {
		updates["nik_ayah"] = req.NIKAyah
	}
	if req.PekerjaanAyah > 0 {
		updates["pekerjaan_ayah"] = req.PekerjaanAyah
	}
	if req.PendidikanAyah > 0 {
		updates["pendidikan_ayah"] = req.PendidikanAyah
	}
	if req.NoHPAyah != "" {
		updates["no_hp_ayah"] = req.NoHPAyah
	}
	if req.AlamatAyah != "" {
		updates["alamat_ayah"] = req.AlamatAyah
	}

	if req.NamaIbu != "" {
		updates["nama_ibu"] = req.NamaIbu
	}
	if req.NIKIbu != "" {
		updates["nik_ibu"] = req.NIKIbu
	}
	if req.PekerjaanIbu > 0 {
		updates["pekerjaan_ibu"] = req.PekerjaanIbu
	}
	if req.PendidikanIbu > 0 {
		updates["pendidikan_ibu"] = req.PendidikanIbu
	}
	if req.NoHPIbu != "" {
		updates["no_hp_ibu"] = req.NoHPIbu
	}
	if req.AlamatIbu != "" {
		updates["alamat_ibu"] = req.AlamatIbu
	}
	if req.NoHP != "" {
		updates["no_hp"] = req.NoHP
	}
	if req.AlamatNoHP != "" {
		updates["alamat_no_hp"] = req.AlamatNoHP
	}

	if req.StatusBerkas != "" {
		updates["status_berkas"] = strings.ToUpper(req.StatusBerkas)
	}
	if req.Kota != "" {
		updates["kota"] = req.Kota
	}
	if req.Provinsi != "" {
		updates["provinsi"] = req.Provinsi
	}
	if req.StatusAyah != "" {
		updates["status_ayah"] = req.StatusAyah
	}
	if req.StatusIbu != "" {
		updates["status_ibu"] = req.StatusIbu
	}
	if req.CatatanBerkas != "" {
		updates["catatan_berkas"] = req.CatatanBerkas
	}
	if req.CompleteDatadiri != nil {
		updates["complete_datadiri"] = *req.CompleteDatadiri
	}
	if req.CompletePerwalian != nil {
		updates["complete_perwalian"] = *req.CompletePerwalian
	}
	if req.CompleteBerkas != nil {
		updates["complete_berkas"] = *req.CompleteBerkas
	}
	if req.IDJalur != nil {
		updates["idjalur"] = *req.IDJalur
	}
	if req.IDSekolah1 != nil {
		updates["idsekolah1"] = *req.IDSekolah1
	}
	if req.IDSekolah2 != nil {
		updates["idsekolah2"] = *req.IDSekolah2
	}
	if req.IDSekolah3 != nil {
		updates["idsekolah3"] = *req.IDSekolah3
	}
	if req.AcceptedSchoolID != nil {
		updates["accepted_school_id"] = *req.AcceptedSchoolID
	}
	if req.AcceptedJalurID != nil {
		updates["accepted_jalur_id"] = *req.AcceptedJalurID
	}
	if req.KKURL != nil {
		updates["berkas_kk"] = *req.KKURL
	}
	if req.AkteURL != nil {
		updates["berkas_akte"] = *req.AkteURL
	}
	if req.KIPURL != nil {
		updates["berkas_kip"] = *req.KIPURL
	}
	if req.PKHURL != nil {
		updates["berkas_pkh"] = *req.PKHURL
	}
	if req.KurangMampuURL != nil {
		updates["berkas_kurang_mampu"] = *req.KurangMampuURL
	}
	if req.RaportURL != nil {
		updates["berkas_raport"] = *req.RaportURL
	}
	if req.SKLURL != nil {
		updates["berkas_skl"] = *req.SKLURL
	}
	if req.SertifikatPrestasi != nil {
		updates["berkas_sertifikat_prestasi"] = *req.SertifikatPrestasi
	}
	if req.NilaiRaporAvg != nil {
		updates["nilai_rapor_avg"] = *req.NilaiRaporAvg
	}
	if req.SkorAkademik != nil {
		updates["skor_akademik"] = *req.SkorAkademik
	}
	if req.SkorNonAkademik != nil {
		updates["skor_non_akademik"] = *req.SkorNonAkademik
	}
	if req.SkorTKA != nil {
		updates["skor_tka"] = *req.SkorTKA
	}
	if req.SkorOSIS != nil {
		updates["skor_osis"] = *req.SkorOSIS
	}
	if req.SkorPramuka != nil {
		updates["skor_pramuka"] = *req.SkorPramuka
	}
	if req.TotalSkorPrestasi != nil {
		updates["total_skor_prestasi"] = *req.TotalSkorPrestasi
	}

	result := s.db.WithContext(ctx).Table("ps_spmb").
		Where("id = ? AND idsekolah1 = ?", pesertaID, sekolahID).
		Updates(updates)
	if result.Error != nil {
		return fmt.Errorf("failed to update peserta: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("peserta tidak ditemukan atau bukan milik sekolah ini")
	}
	if req.IDJalur != nil {
		var idps int
		if err := s.db.WithContext(ctx).Table("ps_spmb").Select("idps").Where("id = ?", pesertaID).Scan(&idps).Error; err == nil && idps > 0 {
			s.db.WithContext(ctx).Table("auth_users").Where("id = ?", idps).Update("idjalur", *req.IDJalur)
		}
	}
	return nil
}

// CreateOperator allows kepala_sekolah to create operator (role=sekolah) for their own school
func (s *AdminSekolahService) CreateOperator(ctx context.Context, kepalasekolahID int, sekolahID int, req *CreateOperatorRequest) error {
	// Verify caller is kepala_sekolah for this sekolah
	var caller models.AdminUser
	if err := s.db.WithContext(ctx).Where("id = ? AND role = ? AND sekolah_id = ?", kepalasekolahID, "kepala_sekolah", sekolahID).First(&caller).Error; err != nil {
		return fmt.Errorf("akses ditolak: hanya kepala sekolah yang dapat membuat operator")
	}

	// Check username/email uniqueness
	var count int64
	s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("username = ?", req.Username).Count(&count)
	if count > 0 {
		return fmt.Errorf("username sudah digunakan")
	}
	s.db.WithContext(ctx).Model(&models.AdminUser{}).Where("email = ?", req.Email).Count(&count)
	if count > 0 {
		return fmt.Errorf("email sudah digunakan")
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	operator := models.AdminUser{
		Username:     req.Username,
		Email:        req.Email,
		PasswordHash: string(hashedPassword),
		FullName:     req.FullName,
		Role:         "sekolah",
		SekolahID:    &sekolahID,
		Phone:        req.Phone,
		IsActive:     true,
		CreatedBy:    &kepalasekolahID,
	}
	return s.db.WithContext(ctx).Create(&operator).Error
}

// GetOperators returns all operators (role=sekolah) for a sekolah
func (s *AdminSekolahService) GetOperators(ctx context.Context, sekolahID int) ([]models.AdminUser, error) {
	var operators []models.AdminUser
	err := s.db.WithContext(ctx).
		Where("sekolah_id = ? AND role = ?", sekolahID, "sekolah").
		Order("created_at DESC").
		Find(&operators).Error
	return operators, err
}

// DeleteOperator removes an operator â€” only by kepala_sekolah of same school
func (s *AdminSekolahService) DeleteOperator(ctx context.Context, kepalasekolahID int, sekolahID int, operatorID int) error {
	var caller models.AdminUser
	if err := s.db.WithContext(ctx).Where("id = ? AND role = ? AND sekolah_id = ?", kepalasekolahID, "kepala_sekolah", sekolahID).First(&caller).Error; err != nil {
		return fmt.Errorf("akses ditolak")
	}
	var op models.AdminUser
	if err := s.db.WithContext(ctx).Where("id = ? AND sekolah_id = ? AND role = ?", operatorID, sekolahID, "sekolah").First(&op).Error; err != nil {
		return fmt.Errorf("operator tidak ditemukan")
	}
	return s.db.WithContext(ctx).Delete(&op).Error
}

// UpdateOperator allows kepala_sekolah to update operator details
func (s *AdminSekolahService) UpdateOperator(ctx context.Context, kepalasekolahID int, sekolahID int, operatorID int, req *UpdateOperatorRequest) error {
	var caller models.AdminUser
	if err := s.db.WithContext(ctx).Where("id = ? AND role = ? AND sekolah_id = ?", kepalasekolahID, "kepala_sekolah", sekolahID).First(&caller).Error; err != nil {
		return fmt.Errorf("akses ditolak")
	}
	var op models.AdminUser
	if err := s.db.WithContext(ctx).Where("id = ? AND sekolah_id = ? AND role = ?", operatorID, sekolahID, "sekolah").First(&op).Error; err != nil {
		return fmt.Errorf("operator tidak ditemukan")
	}

	updates := map[string]interface{}{}

	if req.Username != "" && req.Username != op.Username {
		var count int64
		s.db.WithContext(ctx).Model(&models.AdminUser{}).
			Where("username = ? AND id != ?", req.Username, operatorID).
			Count(&count)
		if count > 0 {
			return fmt.Errorf("username sudah digunakan")
		}
		updates["username"] = req.Username
	}

	if req.Email != "" && req.Email != op.Email {
		var count int64
		s.db.WithContext(ctx).Model(&models.AdminUser{}).
			Where("email = ? AND id != ?", req.Email, operatorID).
			Count(&count)
		if count > 0 {
			return fmt.Errorf("email sudah digunakan")
		}
		updates["email"] = req.Email
	}

	if req.FullName != "" && req.FullName != op.FullName {
		updates["full_name"] = req.FullName
	}

	if req.Phone != "" && req.Phone != op.Phone {
		updates["phone"] = req.Phone
	}

	if req.Password != "" {
		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			return err
		}
		updates["password_hash"] = string(hashedPassword)
	}

	if req.IsActive != nil {
		updates["is_active"] = *req.IsActive
	}

	if len(updates) == 0 {
		return fmt.Errorf("tidak ada data yang diubah")
	}

	return s.db.WithContext(ctx).Model(&op).Updates(updates).Error
}

// ResetOperatorPassword allows kepala_sekolah to reset operator password
func (s *AdminSekolahService) ResetOperatorPassword(ctx context.Context, kepalasekolahID int, sekolahID int, operatorID int, newPassword string) error {
	var caller models.AdminUser
	if err := s.db.WithContext(ctx).Where("id = ? AND role = ? AND sekolah_id = ?", kepalasekolahID, "kepala_sekolah", sekolahID).First(&caller).Error; err != nil {
		return fmt.Errorf("akses ditolak")
	}
	var op models.AdminUser
	if err := s.db.WithContext(ctx).Where("id = ? AND sekolah_id = ? AND role = ?", operatorID, sekolahID, "sekolah").First(&op).Error; err != nil {
		return fmt.Errorf("operator tidak ditemukan")
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	return s.db.WithContext(ctx).Model(&op).Update("password_hash", string(hashedPassword)).Error
}

func (s *AdminSekolahService) GetNilaiPrestasi(ctx context.Context, idps int) ([]models.PrestasiNilai, error) {
	var result []models.PrestasiNilai
	err := s.db.WithContext(ctx).Where("idps = ?", idps).Find(&result).Error
	return result, err
}

func (s *AdminSekolahService) UpsertNilaiPrestasi(ctx context.Context, idps, adminID int, req models.UpsertPrestasiNilaiRequest) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("idps = ?", idps).Delete(&models.PrestasiNilai{}).Error; err != nil {
			return err
		}
		for _, n := range req.Nilai {
			row := models.PrestasiNilai{
				IDPS:           idps,
				ParameterNilai: n.ParameterNilai,
				Nilai:          n.Nilai,
				Keterangan:     n.Keterangan,
				InputBy:        adminID,
			}
			if err := tx.Create(&row).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

// ExportPeserta exports verified peserta data for a sekolah as CSV or Excel
func (s *AdminSekolahService) ExportPeserta(ctx context.Context, sekolahID int, format string) ([]byte, error) {
	pesertas, err := s.GetVerifiedPeserta(ctx, sekolahID, "")
	if err != nil {
		return nil, err
	}

	headers := []string{"No Pendaftaran", "Nama", "NIK", "Jenis Kelamin", "Tempat Lahir", "Tanggal Lahir", "Jalur", "Status Berkas", "Kelurahan", "Tanggal Daftar"}
	var rows [][]string
	for _, p := range pesertas {
		statusBerkas := ""
		if p.StatusBerkas != nil {
			statusBerkas = *p.StatusBerkas
		}
		rows = append(rows, []string{
			p.NoPendaftaran,
			p.Nama,
			p.NIK,
			p.JenisKelamin,
			p.TempatLahir,
			p.TanggalLahir,
			p.Jalur,
			statusBerkas,
			p.Kelurahan,
			p.CreatedAt.Format("2006-01-02 15:04"),
		})
	}

	return buildFile(format, "Laporan Peserta", headers, rows)
}

// IsJalurLocked checks if a specific jalur is already locked for a school
func (s *AdminSekolahService) IsJalurLocked(ctx context.Context, sekolahID int, jalurID int) (bool, error) {
	var count int64
	err := s.db.WithContext(ctx).Table("tr_penetapan_sekolah").
		Where("sekolah_id = ? AND idjalur = ? AND status = 'LOCKED'", sekolahID, jalurID).
		Count(&count).Error
	return count > 0, err
}

// LockPenetapanJalur finalizes graduation for a school and jalur (Kepala Sekolah only)
func (s *AdminSekolahService) LockPenetapanJalur(ctx context.Context, kepalaSekolahID int, sekolahID int, jalurID int) error {
	// 1. Get current jalur info to check its sequence
	var currentJalur models.JalurSPMB
	if err := s.db.WithContext(ctx).Where("id = ?", jalurID).First(&currentJalur).Error; err != nil {
		return fmt.Errorf("jalur tidak ditemukan")
	}

	// 2. Check if there is a previous stage that is not yet locked
	if currentJalur.UrutanTahap > 1 {
		var prevJalurs []models.JalurSPMB
		s.db.WithContext(ctx).Where("jenjang = ? AND urutan_tahap < ?", currentJalur.Jenjang, currentJalur.UrutanTahap).Find(&prevJalurs)

		for _, pj := range prevJalurs {
			locked, _ := s.IsJalurLocked(ctx, sekolahID, int(pj.ID))
			if !locked {
				return fmt.Errorf("tidak dapat menetapkan jalur %s. Silakan selesaikan penetapan jalur %s terlebih dahulu", currentJalur.NamaJalur, pj.NamaJalur)
			}
		}
	}

	// 3. Check if all participants in this jalur have been verified (DITERIMA/DITOLAK)
	var pendingCount int64
	s.db.WithContext(ctx).Table("ps_spmb").
		Where("idsekolah1 = ? AND idjalur = ? AND (status_berkas IN ('PENDING', 'TERVERIFIKASI') OR status_berkas IS NULL)", sekolahID, jalurID).
		Count(&pendingCount)

	if pendingCount > 0 {
		return fmt.Errorf("masih ada %d pendaftar yang belum diproses (diterima/ditolak). Silakan selesaikan verifikasi semua pendaftar terlebih dahulu", pendingCount)
	}

	// 4. Record the lock
	penetapan := models.PenetapanSekolah{
		SekolahID:        sekolahID,
		IDJalur:          jalurID,
		Status:           "LOCKED",
		AdminID:          &kepalaSekolahID,
		TanggalPenetapan: func() *time.Time { t := time.Now(); return &t }(),
	}

	// Upsert penetapan
	err := s.db.WithContext(ctx).Raw(`
		INSERT INTO tr_penetapan_sekolah (sekolah_id, idjalur, status, admin_id, tanggal_penetapan, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, NOW(), NOW())
		ON DUPLICATE KEY UPDATE 
			status = VALUES(status), 
			admin_id = VALUES(admin_id), 
			tanggal_penetapan = VALUES(tanggal_penetapan),
			updated_at = NOW()
	`, penetapan.SekolahID, penetapan.IDJalur, penetapan.Status, penetapan.AdminID, penetapan.TanggalPenetapan).Error

	if err != nil {
		return fmt.Errorf("gagal melakukan penetapan: %w", err)
	}

	return nil
}

// End of file trigger
