"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { getApiUrl } from "@/lib/api";
import { useRouter } from "next/navigation";

// Types
interface AdminUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: "sekolah" | "kepala_sekolah" | "dinas" | "superadmin";
  sekolah_id?: number;
  sekolah_name?: string;
  sekolah_logo?: string;
  sekolah_status?: number;
  jenjang?: string;
  phone?: string;
  is_active: boolean;
  last_login?: string;
}

interface AdminLoginData {
  username: string;
  password: string;
  captcha_id?: string;
  captcha_answer?: string;
}

interface AdminAuthContextType {
  admin: AdminUser | null;
  token: string | null;
  loading: boolean;
  login: (data: AdminLoginData) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  isSekolah: boolean;
  isDinas: boolean;
  isSuperAdmin: boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(
  undefined,
);

// Admin Auth Provider Component
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Load token dan admin dari localStorage saat mount
  useEffect(() => {
    const storedToken = localStorage.getItem("admin_token");
    const storedAdmin = localStorage.getItem("admin_user");

    if (storedToken && storedAdmin) {
      const parsedAdmin = JSON.parse(storedAdmin);
      setToken(storedToken);
      setAdmin(parsedAdmin);

      // Silently refresh profile to get sekolah_name and latest data
      fetch(getApiUrl("/api/v1/admin/auth/me"), {
        headers: { Authorization: `Bearer ${storedToken}` },
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.status && data.data) {
            const freshAdmin = { ...parsedAdmin, ...data.data };
            setAdmin(freshAdmin);
            localStorage.setItem("admin_user", JSON.stringify(freshAdmin));
          }
        })
        .catch(() => {/* keep cached data */ })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (data: AdminLoginData) => {
    try {
      const response = await fetch(getApiUrl("api/v1/admin/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Login gagal");
      }

      const { token: newToken, user: adminData } = result.data;

      // Simpan ke state dan localStorage
      setToken(newToken);
      setAdmin(adminData);
      localStorage.setItem("admin_token", newToken);
      localStorage.setItem("admin_user", JSON.stringify(adminData));

      console.log(
        "Login successful, token saved:",
        newToken.substring(0, 20) + "...",
      );
    } catch (error) {
      throw error;
    }
  };

  const logout = () => {
    setAdmin(null);
    setToken(null);
    localStorage.removeItem("admin_token");
    localStorage.removeItem("admin_user");
    // Redirect ke login admin
    router.push("/admin/login");
  };

  const isAuthenticated = !!admin && !!token;
  const isSekolah = admin?.role === "sekolah" || admin?.role === "kepala_sekolah";
  const isDinas = admin?.role === "dinas";
  const isSuperAdmin = admin?.role === "superadmin";

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        token,
        loading,
        login,
        logout,
        isAuthenticated,
        isSekolah,
        isDinas,
        isSuperAdmin,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

// Custom hook untuk menggunakan AdminAuthContext
export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (context === undefined) {
    throw new Error("useAdminAuth must be used within an AdminAuthProvider");
  }
  return context;
}

// Higher-order component untuk protected admin routes
export function withAdminAuth<P extends object>(
  Component: React.ComponentType<P>,
  allowedRoles?: Array<"sekolah" | "kepala_sekolah" | "dinas" | "superadmin">,
) {
  return function ProtectedComponent(props: P) {
    const { admin, isAuthenticated, loading } = useAdminAuth();
    const router = useRouter();

    useEffect(() => {
      if (!loading) {
        if (!isAuthenticated) {
          router.push("/admin/login");
        } else if (
          allowedRoles &&
          admin &&
          !allowedRoles.includes(admin.role)
        ) {
          // Redirect to appropriate dashboard based on role
          if (admin.role === "sekolah" || admin.role === "kepala_sekolah") {
            router.push("/admin/sekolah");
          } else if (admin.role === "dinas") {
            router.push("/admin/dinas");
          } else if (admin.role === "superadmin") {
            router.push("/admin/super");
          }
        }
      }
    }, [isAuthenticated, admin, loading, allowedRoles, router]);

    if (loading) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat...</p>
          </div>
        </div>
      );
    }

    if (!isAuthenticated) {
      return null;
    }

    if (allowedRoles && admin && !allowedRoles.includes(admin.role)) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <p className="text-red-600 text-lg mb-4">Akses Ditolak</p>
            <p className="text-gray-600">
              Anda tidak memiliki izin untuk mengakses halaman ini.
            </p>
          </div>
        </div>
      );
    }

    return <Component {...props} />;
  };
}
