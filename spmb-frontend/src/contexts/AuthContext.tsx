"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useCallback,
} from "react";
import { useRouter } from "next/navigation";
import { api, setUnauthorizedCallback } from "@/lib/api/client";

// Types
interface User {
  id: number;
  nik: string;
  jenjang: "SD" | "SMP";
  email?: string;
  phone?: string;
  active: number;
  otp_verified?: boolean | number;
  account_verification_status?: "pending" | "verified" | "rejected" | string;
  account_verification_reason?: string | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (
    nik: string,
    password: string,
    captchaId?: string,
    captchaAnswer?: string,
  ) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  verifyOtp: (code: string) => Promise<void>;
  resendOtp: () => Promise<void>;
  isAuthenticated: boolean;
}

interface RegisterData {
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
  captcha_id?: string;
  captcha_answer?: string;
  otp_method?: "email" | "whatsapp";
  gender_confirm?: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Auth Provider Component
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Fungsi clear auth state (reusable)
  const clearAuth = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("spmb_token");
    localStorage.removeItem("spmb_user");
  }, []);

  // Load token dan user dari localStorage saat mount
  useEffect(() => {
    const asyncInit = async () => {
      const storedToken = localStorage.getItem("spmb_token");
      const storedUser = localStorage.getItem("spmb_user");

      if (storedToken && storedUser) {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));

        // Tarik data terbaru dari server agar selalu fresh (misal status otp_verified)
        try {
          const profileRes = await api.getProfile(storedToken);
          if (profileRes.data?.status && profileRes.data?.data) {
            setUser(profileRes.data.data);
            localStorage.setItem(
              "spmb_user",
              JSON.stringify(profileRes.data.data),
            );
          }
        } catch (error: any) {
          // Hanya clear auth jika token invalid (401), gunakan cached data untuk errors lainnya
          if (error?.response?.status === 401) {
            clearAuth();
          } else {
            console.debug("Profile sync skipped (backend unavailable or user not found), using cached data");
          }
        }
      }
      setLoading(false);
    };

    asyncInit();
  }, []);

  // Daftarkan global callback auto-logout saat token 401/expired
  useEffect(() => {
    setUnauthorizedCallback(() => {
      clearAuth();
      router.replace("/auth/login?reason=session_expired");
    });

    // Cleanup saat unmount
    return () => {
      setUnauthorizedCallback(() => {});
    };
  }, [clearAuth, router]);

  // Login function
  const login = async (
    nik: string,
    password: string,
    captchaId?: string,
    captchaAnswer?: string,
  ) => {
    try {
      const response = await api.login({
        nik,
        password,
        captcha_id: captchaId,
        captcha_answer: captchaAnswer,
      });

      if (response.data.status) {
        const { token: newToken, user: newUser } = response.data.data;

        setToken(newToken);
        setUser(newUser);

        // Simpan ke localStorage
        localStorage.setItem("spmb_token", newToken);
        localStorage.setItem("spmb_user", JSON.stringify(newUser));
      } else {
        throw new Error(response.data.message || "Login gagal");
      }
    } catch (error: any) {
      throw error;
    }
  };

  // Register function
  const register = async (data: RegisterData) => {
    try {
      const response = await api.register({
        ...data,
        version: "1.0.0",
        platform_agent:
          typeof window !== "undefined" ? window.navigator.userAgent : "web",
      });

      if (response.data.status) {
        clearAuth();
      } else {
        throw new Error(response.data.message || "Registrasi gagal");
      }
    } catch (error: any) {
      throw error;
    }
  };

  // Verify OTP
  const verifyOtp = async (code: string) => {
    try {
      if (!token) throw new Error("Tidak ada sesi yang aktif");

      const baseUrl = (
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"
      ).replace(/\/api\/v1\/?$/, "");
      const response = await fetch(`${baseUrl}/api/v1/verify-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ otp_code: code }),
      });

      const data = await response.json();
      if (data.status) {
        if (user) {
          const updatedUser = { ...user, otp_verified: true };
          setUser(updatedUser);
          localStorage.setItem("spmb_user", JSON.stringify(updatedUser));
        }
      } else {
        throw new Error(data.message || "Gagal verifikasi OTP");
      }
    } catch (error: any) {
      throw error;
    }
  };

  // Resend OTP
  const resendOtp = async () => {
    try {
      if (!token) throw new Error("Tidak ada sesi yang aktif");

      const baseUrl2 = (
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"
      ).replace(/\/api\/v1\/?$/, "");
      const response = await fetch(`${baseUrl2}/api/v1/resend-otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (!data.status) {
        throw new Error(data.message || "Gagal mengirim ulang OTP");
      }
    } catch (error: any) {
      throw error;
    }
  };

  // Logout function
  const logout = async () => {
    try {
      if (token) {
        await api.logout();
      }
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      clearAuth();
    }
  };

  const value: AuthContextType = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    verifyOtp,
    resendOtp,
    isAuthenticated: !!user && !!token,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Custom hook untuk menggunakan Auth Context
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
