package service

import (
	"strings"

	"github.com/spmb/backend/internal/models"
)

// AchievementService menangani logika perhitungan skor prestasi sesuai JUKNIS 2026/2027
type AchievementService interface {
	CalculateScore(peserta *models.Peserta) (skorAkademik int, skorNonAkademik int, total float64)
}

type achievementService struct{}

func NewAchievementService() AchievementService {
	return &achievementService{}
}

func (s *achievementService) CalculateScore(p *models.Peserta) (int, int, float64) {
	skorAkademik := s.calculateAcademicScore(p.NilaiRaporAvg)
	skorNonAkademik := s.calculateNonAcademicScore(p.JenisPrestasi, p.TingkatPrestasi, p.JenisJuara, p.KategoriPrestasi)
	p.SkorTKA = s.calculateTKAScore(p.KategoriTKA)

	total := float64(skorAkademik) + float64(skorNonAkademik) + float64(p.SkorTKA)
	return skorAkademik, skorNonAkademik, total
}

// calculateAcademicScore menghitung skor berdasarkan rata-rata rapor (Hal 16 Juknis)
// Rentang nilai 0 - 70
// Input bisa 1-5 scale atau 0-100 scale, dikonversi otomatis
func (s *achievementService) calculateAcademicScore(avg float64) int {
	// Convert 1-5 scale to 0-100 if needed
	if avg <= 5 {
		switch int(avg) {
		case 5:
			avg = 95 // Istimewa
		case 4:
			avg = 85 // Sangat Baik
		case 3:
			avg = 75 // Baik
		case 2:
			avg = 65 // Cukup
		case 1:
			avg = 55 // Kurang
		default:
			return 0
		}
	}

	switch {
	case avg >= 97.00:
		return 70
	case avg >= 94.00:
		return 60
	case avg >= 91.00:
		return 50
	case avg >= 88.00:
		return 40
	case avg >= 85.00:
		return 30
	default:
		return 0
	}
}

// calculateNonAcademicScore menghitung skor berdasarkan sertifikat juara (Hal 17 Juknis)
// Rentang nilai 0 - 100 (Nanti dikali 0.3 di total)
func (s *achievementService) calculateNonAcademicScore(jenis string, tingkat string, juara string, kategori string) int {
	if strings.TrimSpace(tingkat) == "" || strings.TrimSpace(juara) == "" {
		return 0
	}

	tLower := strings.ToLower(tingkat)
	jLower := strings.ToLower(juara)
	kLower := strings.ToLower(kategori)
	jenisLower := strings.ToLower(jenis)

	jKey := strings.ReplaceAll(jLower, " ", "_")

	tKey := tLower
	if strings.Contains(tLower, "kota") || strings.Contains(tLower, "kabupaten") {
		tKey = "kota"
	} else if strings.Contains(tLower, "internasional") {
		tKey = "internasional"
	} else if strings.Contains(tLower, "nasional") {
		tKey = "nasional"
	} else if strings.Contains(tLower, "provinsi") {
		tKey = "provinsi"
	} else if strings.Contains(tLower, "regional") {
		tKey = "regional"
	}

	kKey := "perorangan"
	if strings.Contains(kLower, "beregu") {
		kKey = "beregu"
	} else if strings.Contains(kLower, "masal") || strings.Contains(kLower, "massal") {
		kKey = "masal"
	}

	competitionWeights := map[string]map[string]map[string]int{
		"internasional": {
			"juara_1": {"perorangan": 100, "beregu": 95, "masal": 90},
			"juara_2": {"perorangan": 95, "beregu": 90, "masal": 85},
			"juara_3": {"perorangan": 90, "beregu": 85, "masal": 80},
		},
		"nasional": {
			"juara_1": {"perorangan": 85, "beregu": 80, "masal": 75},
			"juara_2": {"perorangan": 80, "beregu": 75, "masal": 70},
			"juara_3": {"perorangan": 75, "beregu": 70, "masal": 65},
		},
		"regional": {
			"juara_1": {"perorangan": 70, "beregu": 65, "masal": 60},
			"juara_2": {"perorangan": 65, "beregu": 60, "masal": 55},
			"juara_3": {"perorangan": 60, "beregu": 55, "masal": 50},
		},
		"provinsi": {
			"juara_1": {"perorangan": 55, "beregu": 50, "masal": 45},
			"juara_2": {"perorangan": 50, "beregu": 45, "masal": 40},
			"juara_3": {"perorangan": 45, "beregu": 40, "masal": 35},
		},
		"kota": {
			"juara_1": {"perorangan": 40, "beregu": 35, "masal": 30},
			"juara_2": {"perorangan": 35, "beregu": 30, "masal": 25},
			"juara_3": {"perorangan": 30, "beregu": 25, "masal": 20},
		},
	}

	nonCompetitionWeights := map[string]map[string]map[string]int{
		"internasional": {
			"juara_1": {"perorangan": 85, "beregu": 80, "masal": 75},
			"juara_2": {"perorangan": 80, "beregu": 75, "masal": 70},
			"juara_3": {"perorangan": 75, "beregu": 70, "masal": 65},
		},
		"nasional": {
			"juara_1": {"perorangan": 70, "beregu": 65, "masal": 60},
			"juara_2": {"perorangan": 65, "beregu": 60, "masal": 55},
			"juara_3": {"perorangan": 60, "beregu": 55, "masal": 50},
		},
		"provinsi": {
			"juara_1": {"perorangan": 55, "beregu": 50, "masal": 45},
			"juara_2": {"perorangan": 50, "beregu": 45, "masal": 40},
			"juara_3": {"perorangan": 45, "beregu": 40, "masal": 35},
		},
		"kota": {
			"juara_1": {"perorangan": 40, "beregu": 35, "masal": 30},
			"juara_2": {"perorangan": 35, "beregu": 30, "masal": 25},
			"juara_3": {"perorangan": 30, "beregu": 25, "masal": 20},
		},
	}

	weights := competitionWeights
	if strings.Contains(jenisLower, "non") {
		weights = nonCompetitionWeights
	}

	if t, ok := weights[tKey]; ok {
		if j, ok := t[jKey]; ok {
			if val, ok := j[kKey]; ok {
				return val
			}
		}
	}

	return 0
}

func (s *achievementService) calculateTKAScore(kategori string) int {
	kLower := strings.ToLower(kategori)
	if strings.Contains(kLower, "istimewa") {
		return 70
	}
	if strings.Contains(kLower, "baik") {
		return 60
	}
	return 0
}
