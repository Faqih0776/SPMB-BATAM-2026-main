package repository

import (
	"context"
	"regexp"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/stretchr/testify/assert"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func setupMockPrestasiDB(t *testing.T) (*gorm.DB, sqlmock.Sqlmock) {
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

func floatPtr(f float64) *float64 {
	return &f
}

func TestPrestasiDocRepository_FindByIDPSGrouped_FiltersBySection(t *testing.T) {
	gormDB, mock := setupMockPrestasiDB(t)
	repo := NewPrestasiDocRepository(gormDB)

	idps := 1

	// The query now only counts non-academic documents from the olahraga_seni section.
	rows := sqlmock.NewRows([]string{
		"id", "idps", "section", "operator_nilai_set", "group_key",
		"jenis_prestasi", "tingkat_prestasi", "kategori_prestasi",
		"sekolah_selected_value", "catatan",
	}).
		AddRow(2, idps, "olahraga_seni", true, "sport_2024", "Olahraga", "Provinsi", "Medali", floatPtr(80), "Juara 2")

	mock.ExpectQuery(regexp.QuoteMeta(
		`SELECT * FROM "ps_prestasi_doc" WHERE idps = $1 AND sekolah_verified = true AND operator_nilai_set = true AND section = 'olahraga_seni' ORDER BY COALESCE(group_key, ''), sekolah_selected_value DESC`)).
		WithArgs(idps).
		WillReturnRows(rows)

	result, err := repo.FindByIDPSGrouped(context.Background(), idps)

	assert.NoError(t, err)
	assert.NotNil(t, result)
	assert.Equal(t, 1, len(result))
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestPrestasiDocRepository_FindAcademicByIDPS_FiltersBySection(t *testing.T) {
	gormDB, mock := setupMockPrestasiDB(t)
	repo := NewPrestasiDocRepository(gormDB)

	idps := 1

	// The query filters by section = 'olimpiade', not by student_academic_selected flag
	// This ensures academic documents are identified by their section field
	rows := sqlmock.NewRows([]string{
		"id", "idps", "section", "operator_nilai_set", "jenis_prestasi",
		"tingkat_prestasi", "kategori_prestasi",
	}).
		AddRow(1, idps, "olimpiade", true, "Olimpiade Sains", "Nasional", "Emas").
		AddRow(2, idps, "olimpiade", true, "Olimpiade Matematika", "Provinsi", "Perak")

	mock.ExpectQuery(regexp.QuoteMeta(
		`SELECT * FROM "ps_prestasi_doc" WHERE idps = $1 AND section = 'olimpiade' AND operator_nilai_set = true`)).
		WithArgs(idps).
		WillReturnRows(rows)

	result, err := repo.FindAcademicByIDPS(context.Background(), idps)

	assert.NoError(t, err)
	assert.NotNil(t, result)
	assert.Equal(t, 2, len(result))
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestPrestasiDocRepository_FindByIDPSGrouped_ExcludesRaportAndTka(t *testing.T) {
	gormDB, mock := setupMockPrestasiDB(t)
	repo := NewPrestasiDocRepository(gormDB)

	idps := 1

	// Mock returns only olahraga_seni sections.
	// raport, tka, and olimpiade are excluded from non-academic grouping.
	rows := sqlmock.NewRows([]string{
		"id", "idps", "section", "operator_nilai_set", "group_key",
		"jenis_prestasi", "tingkat_prestasi", "kategori_prestasi",
		"sekolah_selected_value", "catatan",
	}).
		AddRow(1, idps, "olahraga_seni", true, "key1", "Olahraga", "Nasional", "Emas", floatPtr(100), "")

	mock.ExpectQuery(regexp.QuoteMeta(
		`SELECT * FROM "ps_prestasi_doc" WHERE idps = $1 AND sekolah_verified = true AND operator_nilai_set = true AND section = 'olahraga_seni' ORDER BY COALESCE(group_key, ''), sekolah_selected_value DESC`)).
		WithArgs(idps).
		WillReturnRows(rows)

	result, err := repo.FindByIDPSGrouped(context.Background(), idps)

	assert.NoError(t, err)
	assert.NotNil(t, result)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestPrestasiDocRepository_FindByID_Success(t *testing.T) {
	gormDB, mock := setupMockPrestasiDB(t)
	repo := NewPrestasiDocRepository(gormDB)

	id := 1
	rows := sqlmock.NewRows([]string{
		"id", "idps", "section", "jenis_prestasi",
	}).
		AddRow(id, 1, "olimpiade", "Olimpiade Sains")

	mock.ExpectQuery(regexp.QuoteMeta(
		`SELECT * FROM "ps_prestasi_doc" WHERE id = $1 ORDER BY "ps_prestasi_doc"."id" LIMIT $2`)).
		WithArgs(id, 1).
		WillReturnRows(rows)

	result, err := repo.FindByID(context.Background(), id)

	assert.NoError(t, err)
	assert.NotNil(t, result)
	assert.Equal(t, id, result.ID)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestPrestasiDocRepository_FindByID_NotFound(t *testing.T) {
	gormDB, mock := setupMockPrestasiDB(t)
	repo := NewPrestasiDocRepository(gormDB)

	id := 999
	rows := sqlmock.NewRows([]string{
		"id", "idps", "section", "jenis_prestasi",
	})

	mock.ExpectQuery(regexp.QuoteMeta(
		`SELECT * FROM "ps_prestasi_doc" WHERE id = $1 ORDER BY "ps_prestasi_doc"."id" LIMIT $2`)).
		WithArgs(id, 1).
		WillReturnRows(rows)

	result, err := repo.FindByID(context.Background(), id)

	assert.NoError(t, err)
	assert.Nil(t, result)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestPrestasiDocRepository_UpdateSelection_Success(t *testing.T) {
	gormDB, mock := setupMockPrestasiDB(t)
	repo := NewPrestasiDocRepository(gormDB)

	id := 1
	mock.ExpectBegin()
	// GORM automatically adds updated_at timestamp on updates, so we use regex pattern
	mock.ExpectExec(regexp.QuoteMeta(
		`UPDATE "ps_prestasi_doc" SET "student_academic_selected"=$1,"student_non_academic_selected"=$2,"updated_at"=$3 WHERE id = $4`)).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	err := repo.UpdateSelection(context.Background(), id, true, false)

	assert.NoError(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}
