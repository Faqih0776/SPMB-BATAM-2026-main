package googlesheets

import (
	"context"
	"fmt"
	"strings"

	"github.com/spmb/backend/internal/config"
	"google.golang.org/api/option"
	gsheets "google.golang.org/api/sheets/v4"
)

type UpsertReport struct {
	Inserted int
	Updated  int
}

type Client struct {
	service       *gsheets.Service
	spreadsheetID string
	sheetPrefix   string
}

func NewClient(ctx context.Context, cfg *config.GoogleSheetsSyncConfig) (*Client, error) {
	if err := cfg.ValidateForWrite(); err != nil {
		return nil, err
	}

	opts := []option.ClientOption{}
	switch {
	case cfg.CredentialsJSON != "":
		opts = append(opts, option.WithCredentialsJSON([]byte(cfg.CredentialsJSON)))
	case cfg.CredentialsFile != "":
		opts = append(opts, option.WithCredentialsFile(cfg.CredentialsFile))
	default:
		return nil, fmt.Errorf("google sheets credentials are required")
	}

	opts = append(opts, option.WithScopes(gsheets.SpreadsheetsScope))
	svc, err := gsheets.NewService(ctx, opts...)
	if err != nil {
		return nil, fmt.Errorf("failed to initialize google sheets client: %w", err)
	}

	return &Client{
		service:       svc,
		spreadsheetID: cfg.SpreadsheetID,
		sheetPrefix:   strings.TrimSpace(cfg.SheetPrefix),
	}, nil
}

func (c *Client) SpreadsheetID() string {
	return c.spreadsheetID
}

func (c *Client) SheetTitle(name string) string {
	name = strings.TrimSpace(name)
	if c.sheetPrefix == "" {
		return name
	}
	return c.sheetPrefix + name
}

func (c *Client) EnsureSheet(ctx context.Context, title string, headers []string) error {
	spreadsheet, err := c.service.Spreadsheets.Get(c.spreadsheetID).Fields("sheets.properties.sheetId,sheets.properties.title").Context(ctx).Do()
	if err != nil {
		return fmt.Errorf("failed to load spreadsheet metadata: %w", err)
	}

	var sheetID int64 = -1
	for _, sheet := range spreadsheet.Sheets {
		if sheet.Properties == nil {
			continue
		}
		if sheet.Properties.Title == title {
			sheetID = sheet.Properties.SheetId
			break
		}
	}

	if sheetID < 0 {
		for _, legacyTitle := range c.legacySheetTitles(title) {
			for _, sheet := range spreadsheet.Sheets {
				if sheet.Properties == nil || sheet.Properties.Title != legacyTitle {
					continue
				}
				sheetID = sheet.Properties.SheetId
				_, err = c.service.Spreadsheets.BatchUpdate(c.spreadsheetID, &gsheets.BatchUpdateSpreadsheetRequest{
					Requests: []*gsheets.Request{
						{
							UpdateSheetProperties: &gsheets.UpdateSheetPropertiesRequest{
								Properties: &gsheets.SheetProperties{
									SheetId: sheetID,
									Title:   title,
								},
								Fields: "title",
							},
						},
					},
				}).Context(ctx).Do()
				if err != nil {
					return fmt.Errorf("failed to rename sheet %s to %s: %w", legacyTitle, title, err)
				}
				break
			}
			if sheetID >= 0 {
				break
			}
		}
	}

	if sheetID < 0 {
		resp, err := c.service.Spreadsheets.BatchUpdate(c.spreadsheetID, &gsheets.BatchUpdateSpreadsheetRequest{
			Requests: []*gsheets.Request{
				{
					AddSheet: &gsheets.AddSheetRequest{
						Properties: &gsheets.SheetProperties{Title: title},
					},
				},
			},
		}).Context(ctx).Do()
		if err != nil {
			return fmt.Errorf("failed to create sheet %s: %w", title, err)
		}
		if len(resp.Replies) > 0 && resp.Replies[0].AddSheet != nil && resp.Replies[0].AddSheet.Properties != nil {
			sheetID = resp.Replies[0].AddSheet.Properties.SheetId
		}
	}

	if err := c.ensureHeader(ctx, title, headers); err != nil {
		return err
	}
	if sheetID < 0 {
		return nil
	}
	return c.applySheetStyle(ctx, sheetID, len(headers), title)
}

func (c *Client) UpsertRows(ctx context.Context, title string, headers []string, rows [][]interface{}) (*UpsertReport, error) {
	if err := c.EnsureSheet(ctx, title, headers); err != nil {
		return nil, err
	}

	readRange := sheetRange(title, 1, 0, 1)
	resp, err := c.service.Spreadsheets.Values.Get(c.spreadsheetID, readRange).Context(ctx).Do()
	if err != nil {
		return nil, fmt.Errorf("failed to read existing sync keys for %s: %w", title, err)
	}

	keyToRow := make(map[string]int, len(resp.Values))
	maxRow := 1
	for idx, row := range resp.Values {
		rowNumber := idx + 1
		if rowNumber > maxRow {
			maxRow = rowNumber
		}
		if rowNumber == 1 || len(row) == 0 {
			continue
		}
		key := strings.TrimSpace(fmt.Sprint(row[0]))
		if key == "" {
			continue
		}
		keyToRow[key] = rowNumber
	}

	report := &UpsertReport{}
	valueRanges := make([]*gsheets.ValueRange, 0, len(rows))
	nextRow := maxRow + 1
	endColumn := columnName(len(headers))

	for _, row := range rows {
		if len(row) == 0 {
			continue
		}
		key := strings.TrimSpace(fmt.Sprint(row[0]))
		if key == "" {
			continue
		}

		targetRow, exists := keyToRow[key]
		if !exists {
			targetRow = nextRow
			nextRow++
			keyToRow[key] = targetRow
			report.Inserted++
		} else {
			report.Updated++
		}

		valueRanges = append(valueRanges, &gsheets.ValueRange{
			Range:  fmt.Sprintf("%s!A%d:%s%d", quoteSheetTitle(title), targetRow, endColumn, targetRow),
			Values: [][]interface{}{row},
		})
	}

	for start := 0; start < len(valueRanges); start += 200 {
		end := start + 200
		if end > len(valueRanges) {
			end = len(valueRanges)
		}

		_, err = c.service.Spreadsheets.Values.BatchUpdate(c.spreadsheetID, &gsheets.BatchUpdateValuesRequest{
			ValueInputOption: "RAW",
			Data:             valueRanges[start:end],
		}).Context(ctx).Do()
		if err != nil {
			return nil, fmt.Errorf("failed to batch update sheet %s: %w", title, err)
		}
	}

	return report, nil
}

func (c *Client) ensureHeader(ctx context.Context, title string, headers []string) error {
	if len(headers) == 0 {
		return nil
	}

	resp, err := c.service.Spreadsheets.Values.Get(c.spreadsheetID, sheetRange(title, 1, 1, len(headers))).Context(ctx).Do()
	if err != nil {
		return fmt.Errorf("failed to read sheet header %s: %w", title, err)
	}

	if headersEqual(resp.Values, headers) {
		return nil
	}

	row := make([]interface{}, 0, len(headers))
	for _, header := range headers {
		row = append(row, header)
	}

	_, err = c.service.Spreadsheets.Values.Update(c.spreadsheetID, sheetRange(title, 1, 1, len(headers)), &gsheets.ValueRange{
		Values: [][]interface{}{row},
	}).ValueInputOption("RAW").Context(ctx).Do()
	if err != nil {
		return fmt.Errorf("failed to write sheet header %s: %w", title, err)
	}
	return nil
}

func headersEqual(values [][]interface{}, headers []string) bool {
	if len(values) == 0 || len(values[0]) != len(headers) {
		return false
	}
	for i, header := range headers {
		if strings.TrimSpace(fmt.Sprint(values[0][i])) != header {
			return false
		}
	}
	return true
}

func (c *Client) legacySheetTitles(title string) []string {
	aliases := map[string][]string{
		c.SheetTitle("00 - Ringkasan Utama"):         {c.SheetTitle("00 - Overview")},
		c.SheetTitle("01 - Verifikasi Akun"):         {c.SheetTitle("01 - Account Verification")},
		c.SheetTitle("02 - Status Peserta"):          {c.SheetTitle("02 - Participant Status")},
		c.SheetTitle("03 - Kapasitas per Kecamatan"): {c.SheetTitle("03 - Capacity by Kecamatan")},
		c.SheetTitle("Pengguna"):                     {c.SheetTitle("Users")},
		c.SheetTitle("Peserta"):                      {c.SheetTitle("Participants")},
		c.SheetTitle("Sekolah"):                      {c.SheetTitle("Schools")},
		c.SheetTitle("Cakupan Sekolah"):              {c.SheetTitle("School Zones")},
		c.SheetTitle("Kuota Sekolah"):                {c.SheetTitle("School Quotas")},
		c.SheetTitle("Jalur"):                        {c.SheetTitle("Paths")},
		c.SheetTitle("Kelurahan"):                    {c.SheetTitle("Villages")},
		c.SheetTitle("Pengaduan"):                    {c.SheetTitle("Complaints")},
	}
	return aliases[title]
}

func (c *Client) applySheetStyle(ctx context.Context, sheetID int64, headerCount int, title string) error {
	if headerCount <= 0 {
		return nil
	}

	requests := []*gsheets.Request{
		{
			UpdateSheetProperties: &gsheets.UpdateSheetPropertiesRequest{
				Properties: &gsheets.SheetProperties{
					SheetId: sheetID,
					GridProperties: &gsheets.GridProperties{
						FrozenRowCount: 1,
					},
				},
				Fields: "gridProperties.frozenRowCount",
			},
		},
		{
			RepeatCell: &gsheets.RepeatCellRequest{
				Range: &gsheets.GridRange{
					SheetId:          sheetID,
					StartRowIndex:    0,
					EndRowIndex:      1,
					StartColumnIndex: 0,
					EndColumnIndex:   int64(headerCount),
				},
				Cell: &gsheets.CellData{
					UserEnteredFormat: &gsheets.CellFormat{
						BackgroundColor: &gsheets.Color{
							Red:   0.07,
							Green: 0.23,
							Blue:  0.44,
						},
						TextFormat: &gsheets.TextFormat{
							Bold:            true,
							ForegroundColor: &gsheets.Color{Red: 1, Green: 1, Blue: 1},
						},
						HorizontalAlignment: "CENTER",
						WrapStrategy:        "WRAP",
					},
				},
				Fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,wrapStrategy)",
			},
		},
		{
			SetBasicFilter: &gsheets.SetBasicFilterRequest{
				Filter: &gsheets.BasicFilter{
					Range: &gsheets.GridRange{
						SheetId:          sheetID,
						StartRowIndex:    0,
						StartColumnIndex: 0,
						EndColumnIndex:   int64(headerCount),
					},
				},
			},
		},
		{
			AddBanding: &gsheets.AddBandingRequest{
				BandedRange: &gsheets.BandedRange{
					Range: &gsheets.GridRange{
						SheetId:          sheetID,
						StartRowIndex:    0,
						StartColumnIndex: 0,
						EndColumnIndex:   int64(headerCount),
					},
					RowProperties: &gsheets.BandingProperties{
						HeaderColor:     &gsheets.Color{Red: 0.07, Green: 0.23, Blue: 0.44},
						FirstBandColor:  &gsheets.Color{Red: 0.97, Green: 0.98, Blue: 1.0},
						SecondBandColor: &gsheets.Color{Red: 0.93, Green: 0.96, Blue: 0.99},
						FooterColor:     &gsheets.Color{Red: 0.9, Green: 0.94, Blue: 0.98},
					},
				},
			},
		},
		{
			AutoResizeDimensions: &gsheets.AutoResizeDimensionsRequest{
				Dimensions: &gsheets.DimensionRange{
					SheetId:    sheetID,
					Dimension:  "COLUMNS",
					StartIndex: 0,
					EndIndex:   int64(headerCount),
				},
			},
		},
	}

	if strings.Contains(strings.ToLower(title), "ringkasan") {
		requests = append(requests, &gsheets.Request{
			UpdateDimensionProperties: &gsheets.UpdateDimensionPropertiesRequest{
				Range: &gsheets.DimensionRange{
					SheetId:    sheetID,
					Dimension:  "COLUMNS",
					StartIndex: 1,
					EndIndex:   2,
				},
				Properties: &gsheets.DimensionProperties{
					PixelSize: 220,
				},
				Fields: "pixelSize",
			},
		}, &gsheets.Request{
			UpdateDimensionProperties: &gsheets.UpdateDimensionPropertiesRequest{
				Range: &gsheets.DimensionRange{
					SheetId:    sheetID,
					Dimension:  "COLUMNS",
					StartIndex: 2,
					EndIndex:   3,
				},
				Properties: &gsheets.DimensionProperties{
					PixelSize: 280,
				},
				Fields: "pixelSize",
			},
		})
	}

	_, err := c.service.Spreadsheets.BatchUpdate(c.spreadsheetID, &gsheets.BatchUpdateSpreadsheetRequest{
		Requests: requests,
	}).Context(ctx).Do()
	if err != nil && !strings.Contains(strings.ToLower(err.Error()), "banded range") {
		return fmt.Errorf("failed to apply style for sheet %s: %w", title, err)
	}
	return nil
}

func sheetRange(title string, startRow, endRow, columns int) string {
	if columns < 1 {
		columns = 1
	}
	col := columnName(columns)
	if endRow <= 0 {
		return fmt.Sprintf("%s!A%d:%s", quoteSheetTitle(title), startRow, col)
	}
	return fmt.Sprintf("%s!A%d:%s%d", quoteSheetTitle(title), startRow, col, endRow)
}

func quoteSheetTitle(title string) string {
	return "'" + strings.ReplaceAll(title, "'", "''") + "'"
}

func columnName(column int) string {
	if column <= 0 {
		return "A"
	}

	result := ""
	for column > 0 {
		column--
		result = string(rune('A'+(column%26))) + result
		column /= 26
	}
	return result
}
