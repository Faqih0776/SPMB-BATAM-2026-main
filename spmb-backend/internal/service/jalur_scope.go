package service

import "strings"

func normalizeJalurName(name string) string {
	return strings.ToLower(strings.TrimSpace(name))
}

func isIrisanBasedJalur(name string) bool {
	normalized := normalizeJalurName(name)
	return strings.Contains(normalized, "zonasi") || strings.Contains(normalized, "domisili")
}
