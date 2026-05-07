package service

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/go-pdf/fpdf"
	"github.com/spmb/backend/internal/repository"
)

type CetakService interface {
	GenerateBuktiRegistrasiPDF(ctx context.Context, userID int) ([]byte, string, error)
	GeneratePengumumanPDF(ctx context.Context, userID int) ([]byte, string, error)
}

type cetakServiceImpl struct {
	pesertaRepo repository.PesertaRepository
	sekolahRepo repository.SekolahRepository
	masterRepo  repository.MasterRepository
}

func NewCetakService(
	pesertaRepo repository.PesertaRepository,
	sekolahRepo repository.SekolahRepository,
	masterRepo repository.MasterRepository,
) CetakService {
	return &cetakServiceImpl{
		pesertaRepo: pesertaRepo,
		sekolahRepo: sekolahRepo,
		masterRepo:  masterRepo,
	}
}

func (s *cetakServiceImpl) GenerateBuktiRegistrasiPDF(ctx context.Context, userID int) ([]byte, string, error) {
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return nil, "", err
	}

	pdf := fpdf.New("P", "mm", "A4", "")
	pdf.AddPage()

	// Header Logo & Text
	settings, _ := s.masterRepo.GetSystemSettings(ctx)
	if settings != nil && settings.NavbarLogo != "" {
		logoData, ext, err := downloadImage(settings.NavbarLogo)
		if err == nil {
			pdf.RegisterImageOptionsReader("logo", fpdf.ImageOptions{ImageType: ext}, bytes.NewReader(logoData))
			pdf.Image("logo", 10, 10, 20, 20, false, "", 0, "")
		}
	}

	pdf.SetFont("Arial", "B", 14)
	pdf.SetX(35)
	pdf.CellFormat(0, 7, "PEMERINTAH KOTA BATAM", "", 1, "L", false, 0, "")
	pdf.SetX(35)
	pdf.CellFormat(0, 7, "DINAS PENDIDIKAN", "", 1, "L", false, 0, "")
	pdf.SetX(35)
	pdf.SetFont("Arial", "I", 9)
	pdf.CellFormat(0, 5, "Sistem Penerimaan Peserta Didik Baru (SPMB) Online "+settings.CurrentYear, "B", 1, "L", false, 0, "")
	pdf.Ln(8)

	// Document Title
	pdf.SetFont("Arial", "BU", 12)
	pdf.CellFormat(0, 10, "TANDA BUKTI PENDAFTARAN", "", 1, "C", false, 0, "")
	pdf.SetFont("Arial", "B", 11)
	pdf.CellFormat(0, 5, "NOMOR: "+peserta.NoPendaftaran, "", 1, "C", false, 0, "")
	pdf.Ln(5)

	// Status Verification Section
	pdf.SetFont("Arial", "B", 10)
	pdf.SetFillColor(245, 245, 245)
	pdf.CellFormat(0, 8, "PENTING: STATUS VERIFIKASI", "1", 1, "L", true, 0, "")
	pdf.SetFont("Arial", "B", 11)
	statusText := "STATUS PENDAFTARAN: " + peserta.StatusBerkas
	pdf.CellFormat(0, 10, statusText, "1", 1, "C", false, 0, "")
	pdf.Ln(4)

	col1 := 50.0
	pdf.SetFont("Arial", "B", 10)
	pdf.CellFormat(0, 7, "A. DATA PESERTA DIDIK", "B", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 10)

	pdf.CellFormat(col1, 7, "Nama Lengkap", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+peserta.NamaLengkap, "", 1, "L", false, 0, "")

	pdf.CellFormat(col1, 7, "NIK", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+peserta.NIK, "", 1, "L", false, 0, "")

	nisn := "-"
	if peserta.NISN != nil {
		nisn = *peserta.NISN
	}
	pdf.CellFormat(col1, 7, "NISN", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+nisn, "", 1, "L", false, 0, "")

	pdf.CellFormat(col1, 7, "Tempat, Tgl Lahir", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, fmt.Sprintf(": %s, %s", peserta.TempatLahir, peserta.TanggalLahir.Format("02 January 2006")), "", 1, "L", false, 0, "")

	jk := "Laki-laki"
	if peserta.JenisKelamin == "P" {
		jk = "Perempuan"
	}
	pdf.CellFormat(col1, 7, "Jenis Kelamin", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+jk, "", 1, "L", false, 0, "")

	alamat := "-"
	if peserta.Alamat != nil {
		alamat = *peserta.Alamat
	}
	pdf.CellFormat(col1, 7, "Alamat", "", 0, "L", false, 0, "")
	pdf.MultiCell(0, 7, ": "+alamat, "", "L", false)
	pdf.Ln(2)

	// Section B: Pilihan
	pdf.SetFont("Arial", "B", 10)
	pdf.CellFormat(0, 7, "B. PILIHAN SEKOLAH", "B", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 10)

	pdf.CellFormat(col1, 7, "Jalur Pendaftaran", "", 0, "L", false, 0, "")
	jName := "-"
	if peserta.IDJalur != nil {
		jName, _ = s.pesertaRepo.GetJalurName(ctx, int(*peserta.IDJalur))
	}
	pdf.CellFormat(0, 7, ": "+jName, "", 1, "L", false, 0, "")

	sch1 := "-"
	if peserta.IDSekolah1 != nil {
		sch1, _ = s.pesertaRepo.GetSekolahName(ctx, *peserta.IDSekolah1)
	}
	pdf.CellFormat(col1, 7, "Pilihan 1", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+sch1, "", 1, "L", false, 0, "")

	sch2 := "-"
	if peserta.IDSekolah2 != nil && *peserta.IDSekolah2 > 0 {
		sch2, _ = s.pesertaRepo.GetSekolahName(ctx, *peserta.IDSekolah2)
	}
	pdf.CellFormat(col1, 7, "Pilihan 2", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+sch2, "", 1, "L", false, 0, "")
	pdf.Ln(4)

	// Section C: Status Kelengkapan
	pdf.SetFont("Arial", "B", 10)
	pdf.CellFormat(0, 7, "C. STATUS KELENGKAPAN", "B", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 10)

	statusLabel := func(s int) string {
		if s == 1 {
			return "LENGKAP"
		}
		return "BELUM LENGKAP"
	}

	pdf.CellFormat(col1, 7, "Data Diri", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+statusLabel(peserta.CompleteDataDiri), "", 1, "L", false, 0, "")
	pdf.CellFormat(col1, 7, "Data Orang Tua", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+statusLabel(peserta.CompletePerwalian), "", 1, "L", false, 0, "")
	pdf.CellFormat(col1, 7, "Unggah Berkas", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 7, ": "+statusLabel(peserta.CompleteBerkas), "", 1, "L", false, 0, "")
	pdf.Ln(4)

	// Section D: Data Orang Tua
	pdf.SetFont("Arial", "B", 10)
	pdf.CellFormat(0, 7, "D. DATA ORANG TUA / WALI", "B", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 10)

	// Ayah
	pdf.SetFont("Arial", "B", 9)
	pdf.CellFormat(0, 6, "DATA AYAH", "", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 10)

	nAyah := "-"
	if peserta.NamaAyah != nil {
		nAyah = *peserta.NamaAyah
	}
	pdf.CellFormat(col1, 6, "Nama Ayah", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+nAyah, "", 1, "L", false, 0, "")

	nikAyah := "-"
	if peserta.NIKAyah != nil {
		nikAyah = *peserta.NIKAyah
	}
	pdf.CellFormat(col1, 6, "NIK Ayah", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+nikAyah, "", 1, "L", false, 0, "")

	jobAyah := "-"
	if peserta.PekerjaanAyah != nil {
		jobAyah, _ = s.masterRepo.GetPekerjaanName(ctx, *peserta.PekerjaanAyah)
	}
	pdf.CellFormat(col1, 6, "Pekerjaan", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+jobAyah, "", 1, "L", false, 0, "")

	eduAyah := "-"
	if peserta.PendidikanAyah != nil {
		eduAyah, _ = s.masterRepo.GetPendidikanName(ctx, *peserta.PendidikanAyah)
	}
	pdf.CellFormat(col1, 6, "Pendidikan", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+eduAyah, "", 1, "L", false, 0, "")

	hpAyah := "-"
	if peserta.NoHPAyah != nil && *peserta.NoHPAyah != "" {
		hpAyah = *peserta.NoHPAyah
	}
	pdf.CellFormat(col1, 6, "No. HP Ayah", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+hpAyah, "", 1, "L", false, 0, "")

	alamatAyah := "-"
	if peserta.AlamatAyah != nil && *peserta.AlamatAyah != "" {
		alamatAyah = *peserta.AlamatAyah
	}
	pdf.CellFormat(col1, 6, "Alamat Ayah", "", 0, "L", false, 0, "")
	pdf.MultiCell(0, 5, ": "+alamatAyah, "", "L", false)

	pdf.Ln(2)

	// Ibu
	pdf.SetFont("Arial", "B", 9)
	pdf.CellFormat(0, 6, "DATA IBU", "", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 10)

	nIbu := "-"
	if peserta.NamaIbu != nil {
		nIbu = *peserta.NamaIbu
	}
	pdf.CellFormat(col1, 6, "Nama Ibu", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+nIbu, "", 1, "L", false, 0, "")

	nikIbu := "-"
	if peserta.NIKIbu != nil {
		nikIbu = *peserta.NIKIbu
	}
	pdf.CellFormat(col1, 6, "NIK Ibu", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+nikIbu, "", 1, "L", false, 0, "")

	jobIbu := "-"
	if peserta.PekerjaanIbu != nil {
		jobIbu, _ = s.masterRepo.GetPekerjaanName(ctx, *peserta.PekerjaanIbu)
	}
	pdf.CellFormat(col1, 6, "Pekerjaan", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+jobIbu, "", 1, "L", false, 0, "")

	eduIbu := "-"
	if peserta.PendidikanIbu != nil {
		eduIbu, _ = s.masterRepo.GetPendidikanName(ctx, *peserta.PendidikanIbu)
	}
	pdf.CellFormat(col1, 6, "Pendidikan", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+eduIbu, "", 1, "L", false, 0, "")

	hpIbu := "-"
	if peserta.NoHPIbu != nil && *peserta.NoHPIbu != "" {
		hpIbu = *peserta.NoHPIbu
	}
	pdf.CellFormat(col1, 6, "No. HP Ibu", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+hpIbu, "", 1, "L", false, 0, "")

	alamatIbu := "-"
	if peserta.AlamatIbu != nil && *peserta.AlamatIbu != "" {
		alamatIbu = *peserta.AlamatIbu
	}
	pdf.CellFormat(col1, 6, "Alamat Ibu", "", 0, "L", false, 0, "")
	pdf.MultiCell(0, 5, ": "+alamatIbu, "", "L", false)

	pdf.Ln(2)

	// Kontak
	pdf.SetFont("Arial", "B", 9)
	pdf.CellFormat(0, 6, "KONTAK KELUARGA", "", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 10)

	noHP := "-"
	if peserta.NoHP != nil {
		noHP = *peserta.NoHP
	}
	pdf.CellFormat(col1, 6, "No. HP Utama", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 6, ": "+noHP, "", 1, "L", false, 0, "")

	// QR & Sign
	pdf.Ln(10)
	yStart := pdf.GetY()

	// Real QR Code via Google Charts
	qrURL := fmt.Sprintf("https://chart.googleapis.com/chart?chs=150x150&cht=qr&chl=%s&choe=UTF-8", peserta.NoPendaftaran)
	qrData, _, err := downloadImage(qrURL)
	if err == nil {
		pdf.RegisterImageOptionsReader("qr", fpdf.ImageOptions{ImageType: "png"}, bytes.NewReader(qrData))
		pdf.Image("qr", 20, yStart, 30, 30, false, "", 0, "")
	} else {
		pdf.Rect(20, yStart, 30, 30, "D")
	}

	pdf.SetFont("Arial", "", 6)
	pdf.SetXY(20, yStart+31)
	pdf.CellFormat(30, 3, "SCAN VALIDASI: "+peserta.NoPendaftaran, "", 0, "C", false, 0, "")

	pdf.SetXY(130, yStart)
	pdf.SetFont("Arial", "", 10)
	pdf.CellFormat(0, 5, "Batam, "+time.Now().Format("02 January 2006"), "", 1, "C", false, 0, "")
	pdf.SetX(130)
	pdf.CellFormat(0, 5, "Orang Tua / Wali Peserta,", "", 1, "C", false, 0, "")
	pdf.Ln(15)
	pdf.SetX(130)
	pdf.CellFormat(0, 5, "( ............................................ )", "", 1, "C", false, 0, "")

	pdf.SetY(-20)
	pdf.SetFont("Arial", "I", 8)
	pdf.CellFormat(0, 5, peserta.NoPendaftaran+" - Dicetak otomatis oleh Sistem SPMB Batam", "T", 1, "C", false, 0, "")

	var buf bytes.Buffer
	err = pdf.Output(&buf)
	if err != nil {
		return nil, "", err
	}

	fileName := fmt.Sprintf("Bukti_Pendaftaran_%s.pdf", peserta.NoPendaftaran)
	return buf.Bytes(), fileName, nil
}

func (s *cetakServiceImpl) GeneratePengumumanPDF(ctx context.Context, userID int) ([]byte, string, error) {
	peserta, err := s.pesertaRepo.FindByIDPS(ctx, userID)
	if err != nil {
		return nil, "", err
	}

	sekolah, err := s.pesertaRepo.GetStatusDiterima(ctx, userID)
	if err != nil {
		return nil, "", fmt.Errorf("peserta belum dinyatakan diterima: %w", err)
	}

	pdf := fpdf.New("P", "mm", "A4", "")
	pdf.AddPage()

	// Header
	pdf.SetFont("Arial", "B", 16)
	pdf.CellFormat(0, 10, "PENGUMUMAN KELULUSAN", "", 1, "C", false, 0, "")
	pdf.SetFont("Arial", "B", 14)
	pdf.CellFormat(0, 10, "SPMB KOTA BATAM 2025/2026", "", 1, "C", false, 0, "")
	pdf.Ln(10)

	// Content
	pdf.SetFont("Arial", "", 12)
	pdf.MultiCell(0, 7, "Berdasarkan hasil seleksi Penerimaan Peserta Didik Baru (SPMB) Kota Batam Tahun Ajaran 2025/2026, dengan ini menyatakan bahwa:", "", "L", false)
	pdf.Ln(5)

	pdf.SetFont("Arial", "B", 12)
	pdf.CellFormat(40, 8, "Nama", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 8, ": "+peserta.NamaLengkap, "", 1, "L", false, 0, "")
	pdf.CellFormat(40, 8, "No. Daftar", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 8, ": "+peserta.NoPendaftaran, "", 1, "L", false, 0, "")
	pdf.Ln(5)

	pdf.SetFont("Arial", "B", 16)
	pdf.SetTextColor(0, 128, 0) // Green
	pdf.CellFormat(0, 15, "DINYATAKAN: LULUS / DITERIMA", "1", 1, "C", false, 0, "")
	pdf.SetTextColor(0, 0, 0)
	pdf.Ln(5)

	pdf.SetFont("Arial", "B", 12)
	pdf.CellFormat(40, 8, "Di Sekolah", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 8, ": "+sekolah.NamaSekolah, "", 1, "L", false, 0, "")
	pdf.CellFormat(40, 8, "Melalui Jalur", "", 0, "L", false, 0, "")
	pdf.CellFormat(0, 8, ": "+sekolah.Jalur, "", 1, "L", false, 0, "")

	pdf.Ln(15)
	pdf.SetFont("Arial", "", 10)
	pdf.MultiCell(0, 5, "Catatan: Silakan lakukan pendaftaran ulang di sekolah tersebut sesuai dengan jadwal yang telah ditentukan dengan membawa bukti pendaftaran ini.", "", "L", false)

	pdf.Ln(10)
	pdf.SetFont("Arial", "", 11)
	currDate := time.Now().Format("02 January 2006")
	pdf.CellFormat(0, 5, "Batam, "+currDate, "", 1, "R", false, 0, "")
	pdf.CellFormat(0, 5, "Panitia SPMB Kota Batam", "", 1, "R", false, 0, "")
	pdf.Ln(20)
	pdf.CellFormat(0, 5, "( ............................................ )", "", 1, "R", false, 0, "")

	var buf bytes.Buffer
	err = pdf.Output(&buf)
	if err != nil {
		return nil, "", err
	}

	fileName := fmt.Sprintf("Pengumuman_%s.pdf", peserta.NoPendaftaran)
	return buf.Bytes(), fileName, nil
}

// Helper function to download image
func downloadImage(url string) ([]byte, string, error) {
	resp, err := http.Get(url)
	if err != nil {
		return nil, "", err
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, "", err
	}
	ext := "jpg"
	if strings.Contains(strings.ToLower(url), ".png") {
		ext = "png"
	}
	return data, ext, nil
}
