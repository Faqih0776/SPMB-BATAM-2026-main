package service

import "strings"

func normalizePhoneNumber(phone string) string {
	if phone == "" {
		return ""
	}
	// Hapus semua karakter non-digit
	var clean strings.Builder
	for _, char := range phone {
		if char >= '0' && char <= '9' {
			clean.WriteRune(char)
		}
	}

	s := clean.String()
	// Jika mulai dengan 62 ganti ke s
	if strings.HasPrefix(s, "62") {
		// already normalized
	} else if strings.HasPrefix(s, "0") {
		// Jika mulai dengan 0, ganti ke 62
		s = "62" + s[1:]
	} else if strings.HasPrefix(s, "8") {
		// Jika mulai dengan 8 (langsung provider), tambah 62
		s = "62" + s
	}

	return s
}
