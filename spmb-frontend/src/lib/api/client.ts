import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";

// API Configuration
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const API_KEY = process.env.NEXT_PUBLIC_API_KEY || "spmb-api-key-change-in-production";
const HMAC_SECRET =
  process.env.NEXT_PUBLIC_HMAC_SECRET || "spmb-hmac-secret-key";

// Global unauthorized callback (dipanggil saat token expired/401)
let _onUnauthorized: (() => void) | null = null;
export function setUnauthorizedCallback(cb: () => void) {
  _onUnauthorized = cb;
}

// Create axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: `${API_URL}/api/v1`,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor untuk menambahkan HMAC signature
apiClient.interceptors.request.use(
  (config) => {
    // Tambahkan API Key header untuk semua request
    config.headers.set("X-API-KEY", API_KEY);

    // Generate HMAC signature untuk request yang butuh signature
    // Signature dari: method:path:body:timestamp
    if (config.data && config.headers.get("X-Signature") === true) {
      const method = config.method?.toUpperCase() || "GET";
      const path = config.url || "";
      const body =
        typeof config.data === "string"
          ? config.data
          : JSON.stringify(config.data);
      const timestamp = new Date().toISOString();

      // Generate HMAC signature
      const signature = generateHMACSignature(method, path, body, timestamp);

      // Tambahkan headers
      config.headers.set("X-Signature", `HMAC-SHA256 ${signature}`);
      config.headers.set("X-Timestamp", timestamp);
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Response interceptor untuk error handling + auto-logout saat 401
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error) => {
    if (error.response) {
      const { status, data } = error.response;

      // Handle error status
      switch (status) {
        case 401:
          error.message = "Sesi habis. Silakan login kembali.";
          // Trigger auto-logout jika token invalid/expired
          if (_onUnauthorized) {
            _onUnauthorized();
          }
          break;
        case 403:
          error.message = "Akses ditolak.";
          break;
        case 404:
          error.message = "Data tidak ditemukan.";
          break;
        case 429:
          error.message = "Terlalu banyak request. Silakan coba lagi nanti.";
          break;
        case 500:
          error.message = "Terjadi kesalahan server. Silakan coba lagi.";
          break;
        default:
          error.message = (data as any)?.message || "Terjadi kesalahan.";
      }
    } else if (error.request) {
      error.message =
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.";
    }

    return Promise.reject(error);
  },
);

// HMAC Signature Generation
function generateHMACSignature(
  method: string,
  path: string,
  body: string,
  timestamp: string,
): string {
  // Create payload: method:path:body:timestamp
  const payload = `${method}:${path}:${body}:${timestamp}`;

  // Simple HMAC-SHA256 implementation using Web Crypto API
  // Note: Di production, gunakan library crypto yang proper
  const encoder = new TextEncoder();
  const keyData = encoder.encode(HMAC_SECRET);
  const messageData = encoder.encode(payload);

  // Untuk saat ini, return dummy hash
  // Di production, implementasi proper HMAC dengan Web Crypto API
  return simpleHash(payload);
}

// Simple hash function (placeholder - gunakan crypto proper di production)
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16);
}

// API Functions
export const api = {
  // Auth
  register: (data: {
    nik: string;
    password: string;
    jenjang: "SD" | "SMP";
    nama_lengkap: string;
    nama_panggilan: string;
    tanggal_lahir: string;
    tempat_lahir?: string;
    jenis_kelamin?: "L" | "P";
    idagama?: number;
    idkelurahan?: number;
    alamat?: string;
    asal_sekolah?: string;
    lat?: number;
    long?: number;
    email?: string;
    phone?: string;
    nisn?: string;
    version: string;
    platform_agent: string;
    captcha_id?: string;
    captcha_answer?: string;
    otp_method?: "email" | "whatsapp";
  }) => apiClient.post("/register", data),

  login: (data: {
    nik: string;
    password: string;
    captcha_id?: string;
    captcha_answer?: string;
  }) => apiClient.post("/login", data),

  logout: () => apiClient.post("/logout"),

  refreshToken: (token: string) => apiClient.post("/refresh", { token }),

  // User Profile
  getProfile: (token: string) =>
    apiClient.get("/me", {
      headers: { Authorization: `Bearer ${token}` },
    }),

  updateProfile: (token: string, data: { email?: string; phone?: string }) =>
    apiClient.put("/me", data, {
      headers: { Authorization: `Bearer ${token}` },
    }),

  deleteAccount: (token: string) =>
    apiClient.delete("/me", {
      headers: { Authorization: `Bearer ${token}` },
    }),

  // Peserta
  getPesertaProfile: (token: string) =>
    apiClient.get("/peserta/profile", {
      headers: { Authorization: `Bearer ${token}` },
    }),

  updateDataDiri: (
    token: string,
    data: {
      tempat_lahir: string;
      tanggal_lahir: string;
      jenis_kelamin: "L" | "P";
      idagama: number;
      alamat?: string;
      idkelurahan?: number;
      lat?: number;
      long?: number;
      asal_sekolah?: string;
      kip?: string;
      pkh?: string;
      kurang_mampu: number;
      transportasi?: number;
      khusus: number;
      keterangan_khusus?: string;
    },
  ) =>
    apiClient.put("/peserta/data-diri", data, {
      headers: { Authorization: `Bearer ${token}` },
    }),

  updatePerwalian: (
    token: string,
    data: {
      nama_ayah?: string;
      nik_ayah?: string;
      pekerjaan_ayah?: number;
      pendidikan_ayah?: number;
      nama_ibu?: string;
      nik_ibu?: string;
      pekerjaan_ibu?: number;
      pendidikan_ibu?: number;
      no_hp?: string;
      alamat_no_hp?: string;
    },
  ) =>
    apiClient.put("/peserta/perwalian", data, {
      headers: { Authorization: `Bearer ${token}` },
    }),

  uploadBerkas: (token: string, formData: FormData) =>
    apiClient.put("/peserta/berkas", formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "multipart/form-data",
      },
    }),

  selectSchool: (
    token: string,
    data: { idsekolah1: number; idsekolah2?: number; idjalur: number },
  ) =>
    apiClient.put("/peserta/sekolah", data, {
      headers: { Authorization: `Bearer ${token}` },
    }),

  konfirmasiPendaftaran: (token: string) =>
    apiClient.post(
      "/peserta/konfirmasi",
      {},
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    ),

  getStatus: (token: string) =>
    apiClient.get("/peserta/status", {
      headers: { Authorization: `Bearer ${token}` },
    }),

  getStatusKelulusan: (token: string) =>
    apiClient.get("/peserta/kelulusan", {
      headers: { Authorization: `Bearer ${token}` },
    }),

  // Sekolah
  getAllSekolah: (jenjang: "SD" | "SMP") =>
    apiClient.get("/sekolah", { params: { jenjang } }),

  getSekolahById: (id: number) => apiClient.get(`/sekolah/${id}`),

  getRecommendedSchools: (
    jenjang: "SD" | "SMP",
    lat: number,
    long: number,
    id_kelurahan?: number,
  ) =>
    apiClient.get("/sekolah/recommend", {
      params: { jenjang, lat, long, id_kelurahan },
    }),

  getSekolahByKelurahan: (idKelurahan: number, jenjang: "SD" | "SMP") =>
    apiClient.get(`/sekolah/kelurahan/${idKelurahan}`, {
      params: { jenjang },
    }),

  getSekolahZones: (id: number) => apiClient.get(`/sekolah/${id}/zones`),

  getSekolahWithQuota: (jenjang: "SD" | "SMP") =>
    apiClient.get("/sekolah/quota", { params: { jenjang } }),

  // Pengaduan
  submitPengaduan: (data: {
    nik: string;
    nama: string;
    email?: string;
    no_hp: string;
    pengaduan: string;
    file_ktp?: string;
  }) => apiClient.post("/pengaduan", data),

  getMyPengaduan: (token: string) =>
    apiClient.get("/pengaduan/my", {
      headers: { Authorization: `Bearer ${token}` },
    }),
};

export default apiClient;
