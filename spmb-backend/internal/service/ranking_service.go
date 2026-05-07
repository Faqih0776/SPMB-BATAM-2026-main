package service

import (
	"context"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"

	"github.com/spmb/backend/internal/models"
)

// ── Haversine & distance helpers ─────────────────────────────────────────────

// haversineDistanceKm calculates the great-circle distance in kilometres
// between two WGS-84 coordinates using the Haversine formula.
func haversineDistanceKm(lat1, lon1, lat2, lon2 float64) float64 {
	const R = 6371.0
	dLat := (lat2 - lat1) * math.Pi / 180
	dLon := (lon2 - lon1) * math.Pi / 180
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1*math.Pi/180)*math.Cos(lat2*math.Pi/180)*
			math.Sin(dLon/2)*math.Sin(dLon/2)
	return R * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}

// formatJarakDisplay returns a human-readable distance string.
//
//	< 1 km  →  "500 m"
//	≥ 1 km  →  "1.23 km"
//	< 0     →  "-"  (unknown / coordinates missing)
func formatJarakDisplay(km float64) string {
	if km < 0 {
		return "-"
	}
	if km < 1.0 {
		return fmt.Sprintf("%d m", int(km*1000))
	}
	return fmt.Sprintf("%.2f km", km)
}

// isDistanceBasedJalur returns true when the jalur ranks by physical proximity
// (closest = best rank): Domisili, Zonasi, Afirmasi.
func isDistanceBasedJalur(name string) bool {
	n := strings.ToLower(strings.TrimSpace(name))
	return strings.Contains(n, "zonasi") ||
		strings.Contains(n, "domisili") ||
		strings.Contains(n, "afirmasi")
}

// ── Internal raw-scan row ─────────────────────────────────────────────────────

type rankingRawRow struct {
	ID             int       `gorm:"column:id"`
	IDPS           int       `gorm:"column:idps"`
	NoPendaftaran  string    `gorm:"column:no_pendaftaran"`
	NamaLengkap    string    `gorm:"column:nama_lengkap"`
	StatusBerkas   string    `gorm:"column:status_berkas"`
	PesertaLat     *float64  `gorm:"column:peserta_lat"`
	PesertaLong    *float64  `gorm:"column:peserta_long"`
	CreatedAt      time.Time `gorm:"column:created_at"`
	UpdatedAt      time.Time `gorm:"column:updated_at"`
	Kelurahan      string    `gorm:"column:kelurahan"`
	Kecamatan      string    `gorm:"column:kecamatan"`
	PilihanSekolah int       `gorm:"column:pilihan_sekolah"`
	IDSekolah1     *int      `gorm:"column:idsekolah1"`
	IDSekolah2     *int      `gorm:"column:idsekolah2"`
	TanggalLahir   time.Time `gorm:"column:tanggal_lahir"`
	TotalSkorPrestasi float64 `gorm:"column:total_skor_prestasi"`
}

// ── GetRankingPeserta ─────────────────────────────────────────────────────────

// GetRankingPeserta returns a ranked list of peserta for the given sekolah and
// jalur.
//
// Sorting strategy (per jalur type):
//   - Domisili / Zonasi / Afirmasi → distance ASC  (nearest = rank 1)
//   - Prestasi                     → created_at ASC (earliest registered = rank 1)
//   - Others (Perpindahan, …)      → created_at ASC
//
// Status thresholds (when kuota > 0):
//
//	rank 1 … kuota          → "LOLOS"
//	rank kuota+1 … kuota×1.5 → "CADANGAN"
//	rest                    → "MENUNGGU"
func (s *AdminSekolahService) GetRankingPeserta(ctx context.Context, sekolahID, jalurID int) (*models.RankingResult, error) {
	// ── 1. Sekolah info ───────────────────────────────────────────────────────
	var sekolah struct {
		ID   int      `gorm:"column:id"`
		Nama string   `gorm:"column:nama_sekolah"`
		Lat  *float64 `gorm:"column:lat"`
		Long *float64 `gorm:"column:long"`
	}
	if err := s.db.WithContext(ctx).Raw(`
		SELECT id, nama_sekolah, lat, `+"`long`"+`
		FROM ms_sekolah
		WHERE id = ?
		LIMIT 1
	`, sekolahID).Scan(&sekolah).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil data sekolah: %w", err)
	}
	if sekolah.ID == 0 {
		return nil, fmt.Errorf("sekolah dengan id %d tidak ditemukan", sekolahID)
	}

	// ── 2. Jalur info + per-sekolah kuota ─────────────────────────────────────
	var jalur struct {
		IDJalur   int    `gorm:"column:idjalur"`
		NamaJalur string `gorm:"column:nama_jalur"`
		Kuota     int    `gorm:"column:kuota"`
	}
	if err := s.db.WithContext(ctx).Raw(`
		SELECT j.idjalur,
		       j.nama_jalur,
		       COALESCE(sk.kuota, 0) AS kuota
		FROM   ms_jalurspmb j
		LEFT JOIN ms_sekolah_kuota sk
		       ON sk.idjalur  = j.idjalur
		      AND sk.idsekolah = ?
		WHERE j.idjalur = ?
		LIMIT 1
	`, sekolahID, jalurID).Scan(&jalur).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil data jalur: %w", err)
	}
	if jalur.IDJalur == 0 {
		return nil, fmt.Errorf("jalur dengan id %d tidak ditemukan", jalurID)
	}

	// ── 3. Fetch peserta for this sekolah + jalur ─────────────────────────────
	var rows []rankingRawRow
	if err := s.db.WithContext(ctx).Raw(`
		SELECT
			p.id,
			p.idps,
			COALESCE(p.no_pendaftaran, '')            AS no_pendaftaran,
			COALESCE(p.nama_lengkap,   '')            AS nama_lengkap,
			COALESCE(p.status_berkas,  'PENDING')     AS status_berkas,
			p.lat  AS peserta_lat,
			p.`+"`long`"+` AS peserta_long,
			p.created_at,
			p.updated_at,
			COALESCE(mk.namekelurahan, '') AS kelurahan,
			COALESCE(mk.nama_kecamatan, '') AS kecamatan,
			p.idsekolah1,
			p.idsekolah2,
			CASE 
				WHEN p.idsekolah1 = ? THEN 1
				WHEN p.idsekolah2 = ? THEN 2
				WHEN p.idsekolah3 = ? THEN 3
				ELSE 0
			END as pilihan_sekolah,
			p.tanggal_lahir,
			p.total_skor_prestasi
		FROM ps_spmb p
		LEFT JOIN ms_kelurahan mk ON p.idkelurahan = mk.idkelurahan
		WHERE p.self_konfirmation = 1
		  AND p.idjalur = ?
		  AND (p.idsekolah1 = ? OR p.idsekolah2 = ?)
		  AND UPPER(COALESCE(p.status_berkas, '')) IN ('TERVERIFIKASI', 'APPROVED', 'DITERIMA')
		ORDER BY p.created_at ASC
	`, sekolahID, sekolahID, sekolahID, jalurID, sekolahID, sekolahID).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("gagal mengambil peserta: %w", err)
	}

	// ── 4. Compute distance for each peserta ──────────────────────────────────
	type pesertaWithDist struct {
		row     rankingRawRow
		jarakKm float64 // -1 means unknown (missing coordinates)
	}

	withDist := make([]pesertaWithDist, 0, len(rows))
	hasSekolahCoord := sekolah.Lat != nil && sekolah.Long != nil

	for _, r := range rows {
		// LOGIKA WATERFALL: Jika ini pilihan 2, cek apakah dia sudah "aman" di pilihan 1
		if r.PilihanSekolah > 1 && r.IDSekolah1 != nil {
			// Cek ranking dia di sekolah pilihan 1
			// Untuk menghindari rekursi berat, kita gunakan pengecekan simpel:
			// "Apakah di sekolah P1 dia masuk dalam daftar ranking teratas?"
			isLolosP1 := s.checkIsLolosAtSekolah(ctx, *r.IDSekolah1, jalurID, r.IDPS)
			if isLolosP1 {
				continue // Skip pendaftar ini, dia sudah dapat tempat di P1
			}
		}

		jarak := -1.0
		if hasSekolahCoord && r.PesertaLat != nil && r.PesertaLong != nil {
			jarak = haversineDistanceKm(
				*sekolah.Lat, *sekolah.Long,
				*r.PesertaLat, *r.PesertaLong,
			)
		}
		withDist = append(withDist, pesertaWithDist{row: r, jarakKm: jarak})
	}

	// ── 5. Sort by jalur-specific criteria ────────────────────────────────────
	distBased := isDistanceBasedJalur(jalur.NamaJalur)

	sort.SliceStable(withDist, func(i, j int) bool {
		pi, pj := withDist[i], withDist[j]

		if distBased {
			di, dj := pi.jarakKm, pj.jarakKm

			// Unknown coordinates always go to the end; tie-break on time
			if di < 0 && dj < 0 {
				return pi.row.CreatedAt.Before(pj.row.CreatedAt)
			}
			if di < 0 {
				return false
			}
			if dj < 0 {
				return true
			}
			if di != dj {
				return di < dj
			}
			// Exact tie: earlier registration wins
			return pi.row.CreatedAt.Before(pj.row.CreatedAt)
		}

		// Time-based (Prestasi, Perpindahan, Prioritas, …)
		// ── JUKNIS 2026/2027 TIE-BREAKER FOR PRESTASI ──────────────────────
		isPrestasi := strings.Contains(strings.ToLower(jalur.NamaJalur), "prestasi")
		if isPrestasi {
			// 1. Skor Tertinggi (DESC)
			if pi.row.TotalSkorPrestasi != pj.row.TotalSkorPrestasi {
				return pi.row.TotalSkorPrestasi > pj.row.TotalSkorPrestasi
			}
			// 2. Jarak Terdekat (ASC)
			if pi.jarakKm != pj.jarakKm {
				if pi.jarakKm < 0 { return false }
				if pj.jarakKm < 0 { return true }
				return pi.jarakKm < pj.jarakKm
			}
			// 3. Usia Tertua (ASC TanggalLahir)
			if !pi.row.TanggalLahir.Equal(pj.row.TanggalLahir) {
				return pi.row.TanggalLahir.Before(pj.row.TanggalLahir)
			}
		}

		return pi.row.CreatedAt.Before(pj.row.CreatedAt)
	})

	// ── 6. Assign ranking & status ────────────────────────────────────────────
	kuota := jalur.Kuota
	cadanganMax := int(math.Round(float64(kuota) * 1.5))

	ranked := make([]models.PesertaRankingItem, 0, len(withDist))
	lolos, cadangan, menunggu := 0, 0, 0

	for rank, pd := range withDist {
		rankNum := rank + 1

		var statusRanking string
		switch {
		case kuota > 0 && rankNum <= kuota:
			statusRanking = "LOLOS"
			lolos++
		case cadanganMax > 0 && rankNum <= cadanganMax:
			statusRanking = "CADANGAN"
			cadangan++
		default:
			statusRanking = "MENUNGGU"
			menunggu++
		}

		ranked = append(ranked, models.PesertaRankingItem{
			Ranking:       rankNum,
			ID:            pd.row.ID,
			IDPS:          pd.row.IDPS,
			NoPendaftaran: pd.row.NoPendaftaran,
			NamaLengkap:   pd.row.NamaLengkap,
			StatusBerkas:  pd.row.StatusBerkas,
			Jalur:         jalur.NamaJalur,
			JarakKm:       pd.jarakKm,
			JarakDisplay:  formatJarakDisplay(pd.jarakKm),
			StatusRanking: statusRanking,
			CreatedAt:     pd.row.CreatedAt,
			UpdatedAt:     pd.row.UpdatedAt,
			Kelurahan:     pd.row.Kelurahan,
			Kecamatan:     pd.row.Kecamatan,
			Lat:           pd.row.PesertaLat,
			Long:          pd.row.PesertaLong,
			TanggalLahir:  pd.row.TanggalLahir,
			TotalSkorPrestasi: pd.row.TotalSkorPrestasi,
		})
	}

	// ── 7. Build final response ───────────────────────────────────────────────
	return &models.RankingResult{
		Sekolah: models.RankingSekolahInfo{
			ID:   sekolah.ID,
			Nama: sekolah.Nama,
			Lat:  sekolah.Lat,
			Long: sekolah.Long,
		},
		Jalur: models.RankingJalurInfo{
			ID:    jalur.IDJalur,
			Nama:  jalur.NamaJalur,
			Kuota: kuota,
		},
		Ranking:  ranked,
		Total:    len(ranked),
		Kuota:    kuota,
		Lolos:    lolos,
		Cadangan: cadangan,
		Menunggu: menunggu,
	}, nil
}

// checkIsLolosAtSekolah mengecek apakah seorang peserta masuk kuota di sekolah tertentu (Hanya cek P1)
func (s *AdminSekolahService) checkIsLolosAtSekolah(ctx context.Context, sekolahID, jalurID, pesertaID int) bool {
	// 1. Ambil kuota jalur di sekolah tersebut
	var kuota int
	s.db.WithContext(ctx).Raw(`
		SELECT kuota FROM ms_sekolah_jalur 
		WHERE idsekolah = ? AND idjalur = ?
		LIMIT 1
	`, sekolahID, jalurID).Scan(&kuota)

	if kuota <= 0 {
		return false
	}

	// 2. Ambil semua pendaftar yang menjadikan sekolah ini PILIHAN 1
	var rows []rankingRawRow
	s.db.WithContext(ctx).Raw(`
		SELECT 
			p.id, p.idps, p.lat as peserta_lat, p.`+"`long`"+` as peserta_long, p.created_at
		FROM ps_spmb p
		WHERE p.idsekolah1 = ? 
		  AND p.idjalur = ?
		  AND p.self_konfirmation = 1
		  AND UPPER(COALESCE(p.status_berkas, '')) IN ('TERVERIFIKASI', 'APPROVED', 'DITERIMA')
	`, sekolahID, jalurID).Scan(&rows)

	if len(rows) == 0 {
		return false
	}

	// 3. Ambil koordinat sekolah untuk hitung jarak
	var sekolah struct {
		Lat *float64; Long *float64
	}
	s.db.WithContext(ctx).Raw("SELECT lat, `long` FROM ms_sekolah WHERE id = ?", sekolahID).Scan(&sekolah)

	// 4. Hitung jarak dan sorting murni
	type item struct { idps int; dist float64; created time.Time }
	list := make([]item, len(rows))
	for i, r := range rows {
		dist := -1.0
		if sekolah.Lat != nil && r.PesertaLat != nil {
			dist = haversineDistanceKm(*sekolah.Lat, *sekolah.Long, *r.PesertaLat, *r.PesertaLong)
		}
		list[i] = item{r.IDPS, dist, r.CreatedAt}
	}

	sort.Slice(list, func(i, j int) bool {
		if list[i].dist != list[j].dist {
			if list[i].dist < 0 { return false }
			if list[j].dist < 0 { return true }
			return list[i].dist < list[j].dist
		}
		return list[i].created.Before(list[j].created)
	})

	// 5. Cek apakah pesertaID masuk dalam top <kuota>
	for rank, it := range list {
		if rank+1 > kuota { break }
		if it.idps == pesertaID {
			return true
		}
	}

	return false
}

// ── computeDistanceAndRanking (used by GetPesertaBySekolah) ──────────────────

// computeDistanceAndRanking fills in JarakKm, JarakDisplay, and Ranking on
// each item of list.  Rankings are computed per-jalur group using the same
// sorting logic as GetRankingPeserta.  The slice is mutated in-place.
func computeDistanceAndRanking(
	ctx context.Context,
	s *AdminSekolahService,
	list []models.PesertaWithBerkas,
	sekolahLat, sekolahLong *float64,
	jalurID int,
) []models.PesertaWithBerkas {
	hasCoord := sekolahLat != nil && sekolahLong != nil
	
	// Step 0: Filter Waterfall - Hapus pendaftar P2 yang sudah lulus di P1
	filtered := make([]models.PesertaWithBerkas, 0, len(list))
	for _, p := range list {
		// Cari tahu apakah ini Pilihan 2 (asumsi idsekolah2 == sekolahID saat ini)
		// Kita butuh informasi pilihan sekolah di sini. 
		// Karena PesertaWithBerkas mungkin tidak punya field PilihanSekolah, 
		// kita asumsikan p.IDSekolah1 != sekolahID (artinya dia P2)
		
		isP2 := p.IDSekolah1 != nil && *p.IDSekolah1 != 0 && *p.IDSekolah1 != p.IDSekolahCurrent
		
		if isP2 && p.IDSekolah1 != nil {
			if s.checkIsLolosAtSekolah(ctx, *p.IDSekolah1, jalurID, p.IDPS) {
				continue // Peserta sudah lulus di P1, jangan tampilkan di antrean verifikasi P2
			}
		}
		filtered = append(filtered, p)
	}
	
	list = filtered

	// Step 1: Fill distances
	for i := range list {
		if hasCoord && list[i].PesertaLat != nil && list[i].PesertaLong != nil {
			km := haversineDistanceKm(
				*sekolahLat, *sekolahLong,
				*list[i].PesertaLat, *list[i].PesertaLong,
			)
			list[i].JarakKm = km
			list[i].JarakDisplay = formatJarakDisplay(km)
		} else {
			list[i].JarakKm = -1
			list[i].JarakDisplay = "-"
		}
	}

	// Step 2: Group by jalur, sort within each group, assign ranking
	jalurGroups := make(map[string][]int)
	for i, p := range list {
		jalurGroups[p.Jalur] = append(jalurGroups[p.Jalur], i)
	}

	for jalurName, indices := range jalurGroups {
		distBased := isDistanceBasedJalur(jalurName)

		sort.SliceStable(indices, func(a, b int) bool {
			ia, ib := list[indices[a]], list[indices[b]]

			if distBased {
				da, db := ia.JarakKm, ib.JarakKm
				if da < 0 && db < 0 {
					return ia.CreatedAt.Before(ib.CreatedAt)
				}
				if da < 0 {
					return false
				}
				if db < 0 {
					return true
				}
				if da != db {
					return da < db
				}
				return ia.CreatedAt.Before(ib.CreatedAt)
			}
			if strings.Contains(strings.ToLower(jalurName), "prestasi") {
				// 1. Skor (DESC)
				if ia.TotalSkorPrestasi != ib.TotalSkorPrestasi {
					return ia.TotalSkorPrestasi > ib.TotalSkorPrestasi
				}
				// 2. Jarak (ASC)
				if ia.JarakKm != ib.JarakKm {
					if ia.JarakKm < 0 { return false }
					if ib.JarakKm < 0 { return true }
					return ia.JarakKm < ib.JarakKm
				}
				// 3. Usia (ASC TanggalLahir)
				// Note: PesertaWithBerkas uses string for TanggalLahir, convert to time.Time
				ta, _ := time.Parse("2006-01-02", ia.TanggalLahir[:10])
				tb, _ := time.Parse("2006-01-02", ib.TanggalLahir[:10])
				if !ta.Equal(tb) {
					return ta.Before(tb)
				}
			}

			return ia.CreatedAt.Before(ib.CreatedAt)
		})

		for rank, idx := range indices {
			list[idx].Ranking = rank + 1
		}
	}
	return list
}
