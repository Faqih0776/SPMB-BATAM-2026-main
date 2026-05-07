import {
  getRegistrationStepState,
  isPrestasiJalurStatus,
  RegistrationStatusSource,
} from '../registration-steps';

describe('Registration Step Flow', () => {
  // ============================================
  // SCENARIO 1: Jalur NON-PRESTASI (Zonasi, Mutasi, dll)
  // ============================================
  describe('Jalur Non-Prestasi (Zonasi, Mutasi, etc)', () => {
    test('Step 1: Data Diri harus open di awal', () => {
      const status: RegistrationStatusSource = {
        idsekolah1: null,
        idjalur: null,
        nama_jalur: 'Zonasi',
        complete_datadiri: null,
      };
      const state = getRegistrationStepState(status);

      expect(state.dataDiriOpen).toBe(true);
      expect(state.jalurOpen).toBe(false);
      expect(state.berkasOpen).toBe(false);
      expect(state.prestasiOpen).toBe(false);
      expect(state.perwalianOpen).toBe(false);
      expect(state.sekolahOpen).toBe(false);
    });

    test('Step 2: Jalur open setelah Data Diri selesai', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: null,
        nama_jalur: 'Zonasi',
      };
      const state = getRegistrationStepState(status);

      expect(state.dataDiriDone).toBe(true);
      expect(state.dataDiriOpen).toBe(true);
      expect(state.jalurOpen).toBe(true);
      expect(state.berkasOpen).toBe(false); // NOT OPEN YET
      expect(state.prestasiOpen).toBe(false);
      expect(state.perwalianOpen).toBe(false);
    });

    test('Step 3: Berkas open setelah Jalur dipilih (Non-Prestasi skip prestasi)', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 1,
        nama_jalur: 'Zonasi',
        complete_prestasi: null, // Tidak ada prestasi
      };
      const state = getRegistrationStepState(status);

      expect(state.jalurDone).toBe(true);
      expect(state.prestasiOpen).toBe(false); // Should NOT open for non-prestasi
      expect(state.prestasiDone).toBe(true); // Auto-pass for non-prestasi
      expect(state.berkasOpen).toBe(true); // OPEN after jalur
      expect(state.perwalianOpen).toBe(false); // NOT OPEN YET (berkas not done)
    });

    test('Step 4: Perwalian open setelah Berkas selesai', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 1,
        nama_jalur: 'Zonasi',
        complete_berkas: 1,
      };
      const state = getRegistrationStepState(status);

      expect(state.berkasOpen).toBe(true);
      expect(state.berkasDone).toBe(true);
      expect(state.perwalianOpen).toBe(true); // OPEN after berkas done
      expect(state.sekolahOpen).toBe(false); // NOT OPEN YET (perwalian not done)
    });

    test('Step 5: Sekolah open setelah Perwalian selesai', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 1,
        nama_jalur: 'Zonasi',
        complete_berkas: 1,
        complete_perwalian: 1,
      };
      const state = getRegistrationStepState(status);

      expect(state.perwalianDone).toBe(true);
      expect(state.sekolahOpen).toBe(true); // OPEN after perwalian done
      expect(state.konfirmasiOpen).toBe(false); // NOT OPEN YET (sekolah not selected)
    });

    test('Step 6: Konfirmasi open setelah Sekolah dipilih', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 1,
        nama_jalur: 'Zonasi',
        complete_berkas: 1,
        complete_perwalian: 1,
        idsekolah1: 1,
      };
      const state = getRegistrationStepState(status);

      expect(state.sekolahDone).toBe(true);
      expect(state.konfirmasiOpen).toBe(true); // OPEN after all steps done
    });
  });

  // ============================================
  // SCENARIO 2: Jalur PRESTASI
  // ============================================
  describe('Jalur Prestasi (with Prestasi step)', () => {
    test('Step 1-2: Data Diri + Jalur same as non-prestasi', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 2,
        nama_jalur: 'Prestasi Akademik',
      };
      const state = getRegistrationStepState(status);

      expect(state.jalurOpen).toBe(true);
      expect(state.prestasiOpen).toBe(true); // OPEN for prestasi
    });

    test('Step 3: Berkas NOT open until Prestasi is done', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 2,
        nama_jalur: 'Prestasi Akademik',
        complete_prestasi: null, // Prestasi NOT done
      };
      const state = getRegistrationStepState(status);

      expect(state.prestasiOpen).toBe(true);
      expect(state.prestasiDone).toBe(false);
      expect(state.berkasOpen).toBe(false); // BLOCKED until prestasi done
    });

    test('Step 4: Berkas open after Prestasi is done', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 2,
        nama_jalur: 'Prestasi Akademik',
        complete_prestasi: 1, // Prestasi DONE
      };
      const state = getRegistrationStepState(status);

      expect(state.prestasiDone).toBe(true);
      expect(state.berkasOpen).toBe(true); // OPEN after prestasi done
      expect(state.perwalianOpen).toBe(false); // NOT OPEN YET
    });

    test('Full flow: All steps for prestasi', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 2,
        nama_jalur: 'Prestasi Akademik',
        complete_prestasi: 1,
        complete_berkas: 1,
        complete_perwalian: 1,
        idsekolah1: 1,
      };
      const state = getRegistrationStepState(status);

      expect(state.dataDiriOpen).toBe(true);
      expect(state.jalurOpen).toBe(true);
      expect(state.prestasiOpen).toBe(true);
      expect(state.berkasOpen).toBe(true);
      expect(state.perwalianOpen).toBe(true);
      expect(state.sekolahOpen).toBe(true);
      expect(state.konfirmasiOpen).toBe(true);
    });

    test('Tetap terdeteksi prestasi walau nama jalur tidak eksplisit', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 2,
        nama_jalur: 'Bude',
        jenis_prestasi: 'Kompetisi',
      };
      const state = getRegistrationStepState(status);

      expect(isPrestasiJalurStatus(status)).toBe(true);
      expect(state.prestasiOpen).toBe(true);
      expect(state.prestasiDone).toBe(true);
      expect(state.berkasOpen).toBe(true);
    });
  });

  // ============================================
  // SCENARIO 3: BERKAS REVISION
  // ============================================
  describe('Berkas Revision Flow', () => {
    test('Semua step kembali editable jika berkas perlu revisi', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 1,
        nama_jalur: 'Zonasi',
        complete_berkas: 1,
        complete_perwalian: 1,
        idsekolah1: 1,
        self_konfirmation: null,
        status_berkas: 'REVISI',
      };
      const state = getRegistrationStepState(status);

      expect(state.dataDiriOpen).toBe(true);
      expect(state.jalurOpen).toBe(true);
      expect(state.berkasOpen).toBe(true);
      expect(state.perwalianOpen).toBe(true);
      expect(state.sekolahOpen).toBe(true);
      expect(state.konfirmasiOpen).toBe(false); // Can't confirm, need to fix berkas first
    });
  });

  // ============================================
  // SCENARIO 4: NO SKIPPING - Strict sequential
  // ============================================
  describe('No Step Skipping - Strict Sequential', () => {
    test('Tidak bisa skip ke Berkas jika Data Diri belum done', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: null, // NOT DONE
        idjalur: 1,
        nama_jalur: 'Zonasi',
      };
      const state = getRegistrationStepState(status);

      expect(state.dataDiriDone).toBe(false);
      expect(state.berkasOpen).toBe(false); // BLOCKED
    });

    test('Tidak bisa skip ke Perwalian jika Berkas belum done', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 1,
        nama_jalur: 'Zonasi',
        complete_berkas: null, // NOT DONE
      };
      const state = getRegistrationStepState(status);

      expect(state.berkasOpen).toBe(true);
      expect(state.berkasDone).toBe(false);
      expect(state.perwalianOpen).toBe(false); // BLOCKED
    });

    test('Tidak bisa skip ke Sekolah jika Perwalian belum done', () => {
      const status: RegistrationStatusSource = {
        complete_datadiri: 1,
        idjalur: 1,
        nama_jalur: 'Zonasi',
        complete_berkas: 1,
        complete_perwalian: null, // NOT DONE
      };
      const state = getRegistrationStepState(status);

      expect(state.perwalianOpen).toBe(true);
      expect(state.perwalianDone).toBe(false);
      expect(state.sekolahOpen).toBe(false); // BLOCKED
    });
  });
});
