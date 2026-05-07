package repository

import (
	"context"
	"regexp"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/spmb/backend/internal/models"
	"github.com/stretchr/testify/assert"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func strPtr(s string) *string {
	return &s
}

func setupMockDB(t *testing.T) (*gorm.DB, sqlmock.Sqlmock) {
	db, mock, err := sqlmock.New()
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a stub database connection", err)
	}

	gormDB, err := gorm.Open(postgres.New(postgres.Config{
		Conn: db,
	}), &gorm.Config{})
	if err != nil {
		t.Fatalf("an error '%s' was not expected when opening a gorm database", err)
	}

	return gormDB, mock
}
func TestPesertaRepositoryImpl_Create(t *testing.T) {
	gormDB, mock := setupMockDB(t)
	repo := NewPesertaRepository(gormDB)

	peserta := &models.Peserta{
		IDPS:          1,
		NamaLengkap:   "Test User",
		NIK:           "1234567890123456",
		NoPendaftaran: "20240001",
	}

	for _, column := range []string{"idsekolah3", "age_special_case", "berasal_dari_tk", "asal_tk", "kota", "provinsi", "gender_confirm"} {
		mock.ExpectQuery(regexp.QuoteMeta(`SELECT count(*) FROM INFORMATION_SCHEMA.columns WHERE table_schema = CURRENT_SCHEMA() AND table_name = $1 AND column_name = $2`)).
			WithArgs("ps_spmb", column).
			WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(1))
	}
	mock.ExpectBegin()
	mock.ExpectExec(`INSERT INTO "ps_spmb".*`).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	err := repo.Create(context.Background(), peserta)
	assert.NoError(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestPesertaRepositoryImpl_FindByIDPS(t *testing.T) {
	gormDB, mock := setupMockDB(t)
	repo := NewPesertaRepository(gormDB)

	peserta := &models.Peserta{
		ID:            1,
		IDPS:          1,
		NamaLengkap:   "Test User",
		NIK:           "1234567890123456",
		NoPendaftaran: "20240001",
	}

	rows := sqlmock.NewRows([]string{"id", "idps", "nama_lengkap", "nik", "no_pendaftaran", "idjalur", "jenjang", "kelurahan", "kecamatan"}).
		AddRow(peserta.ID, peserta.IDPS, peserta.NamaLengkap, peserta.NIK, peserta.NoPendaftaran, nil, "SD", "Sadai", "Bengkong")

	mock.ExpectQuery(regexp.QuoteMeta(`SELECT 
			ps_spmb.*,
			auth_users.idjalur,
			auth_users.jenjang AS jenjang,
			COALESCE(ms_kelurahan.namekelurahan, '') AS kelurahan,
			COALESCE(ms_kelurahan.nama_kecamatan, '') AS kecamatan
		 FROM "ps_spmb" LEFT JOIN auth_users ON auth_users.id = ps_spmb.idps LEFT JOIN ms_kelurahan ON ms_kelurahan.idkelurahan = ps_spmb.idkelurahan WHERE ps_spmb.idps = $1 ORDER BY "ps_spmb"."id" LIMIT $2`)).
		WithArgs(peserta.IDPS, 1).
		WillReturnRows(rows)

	result, err := repo.FindByIDPS(context.Background(), int(peserta.IDPS))
	assert.NoError(t, err)
	if assert.NotNil(t, result) {
		assert.Equal(t, peserta.IDPS, result.IDPS)
		assert.Equal(t, peserta.NamaLengkap, result.NamaLengkap)
		assert.Equal(t, peserta.NIK, result.NIK)
		assert.Equal(t, peserta.NoPendaftaran, result.NoPendaftaran)
		assert.Equal(t, "Sadai", result.Kelurahan)
		assert.Equal(t, "Bengkong", result.Kecamatan)
	}
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestPesertaRepositoryImpl_UpdateDataDiri(t *testing.T) {
	gormDB, mock := setupMockDB(t)
	repo := NewPesertaRepository(gormDB)

	userID := 1
	peserta := &models.Peserta{
		TempatLahir:      "Test City",
		TanggalLahir:     time.Now(),
		JenisKelamin:     "L",
		IDAgama:          1,
		Alamat:           strPtr("Test Address"),
		AsalSekolah:      strPtr("Test School"),
		KurangMampu:      0,
		Desil:            0,
		Khusus:           0,
		KeteranganKhusus: strPtr(""),
	}

	for _, column := range []string{"berasal_dari_tk", "asal_tk", "kota", "provinsi", "gender_confirm"} {
		mock.ExpectQuery(regexp.QuoteMeta(`SELECT count(*) FROM INFORMATION_SCHEMA.columns WHERE table_schema = CURRENT_SCHEMA() AND table_name = $1 AND column_name = $2`)).
			WithArgs("ps_spmb", column).
			WillReturnRows(sqlmock.NewRows([]string{"count"}).AddRow(1))
	}
	mock.ExpectBegin()
	mock.ExpectExec(regexp.QuoteMeta(`UPDATE "ps_spmb" SET`)).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	err := repo.UpdateDataDiri(context.Background(), userID, peserta)
	assert.NoError(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}
