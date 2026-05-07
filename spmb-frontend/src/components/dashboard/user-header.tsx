"use client"

import { useState, useEffect } from "react"
import { Bell, Search, Settings, User, LogOut, LayoutDashboard, ChevronDown, CheckCheck, Clock3, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ModeToggle } from "@/components/mode-toggle"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/contexts/AuthContext"
import { getApiUrl } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import Link from "next/link"
import { useRouter } from "next/navigation"

interface UserHeaderProps {
    sidebarTrigger?: React.ReactNode
}

interface NotificationItem {
    id: number
    title: string
    content: string
    type: string
    is_read: boolean
    created_at: string
}

export function UserHeader({ sidebarTrigger }: UserHeaderProps) {
    const { user, logout, token } = useAuth()
    const router = useRouter()
    const [notifications, setNotifications] = useState<NotificationItem[]>([])
    const [unreadCount, setUnreadCount] = useState(0)

    const loadNotifications = async () => {
        if (!token || !user) return

        try {
            const response = await fetch(getApiUrl("/api/v1/notifications"), {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (!response.ok) return

            const data = await response.json()
            if (data.status && Array.isArray(data.data)) {
                const list = data.data as NotificationItem[]
                setNotifications(list.slice(0, 5))
                setUnreadCount(list.filter((item) => !item.is_read).length)
            }
        } catch (err) {
            console.warn("User Header notifications error:", err)
        }
    }

    useEffect(() => {
        void loadNotifications()
    }, [token, user])

    const handleMarkAsRead = async (id: number) => {
        if (!token) return
        try {
            await fetch(getApiUrl(`/api/v1/notifications/${id}/read`), {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}` }
            })
            await loadNotifications()
        } catch (err) {
            console.warn("Failed to mark notification as read:", err)
        }
    }

    const handleMarkAllAsRead = async () => {
        if (!token || unreadCount === 0) return
        try {
            await fetch(getApiUrl("/api/v1/notifications/read-all"), {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}` }
            })
            await loadNotifications()
        } catch (err) {
            console.warn("Failed to mark all notifications as read:", err)
        }
    }

    const formatNotificationTime = (value: string) => {
        if (!value) return "Baru saja"
        const date = new Date(value)
        if (Number.isNaN(date.getTime())) return value
        return date.toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        })
    }

    const handleLogout = async () => {
        if (confirm("Apakah Anda yakin ingin keluar?")) {
            await logout()
            window.location.href = "/auth/login"
        }
    }

    if (!user) return null

    return (
        <header className="flex h-16 shrink-0 items-center justify-between border-b bg-white dark:bg-slate-900 px-6 shadow-sm sticky top-0 z-40 transition-all duration-300">
            <div className="flex items-center gap-4">
                {sidebarTrigger}
                <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-800 hidden md:block mx-2" />
                <div className="hidden lg:flex items-center gap-2 group cursor-pointer" onClick={() => router.push('/dashboard')}>
                    <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm shadow-blue-500/10">
                        <LayoutDashboard className="h-4 w-4" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">DASHBOARD</p>
                        <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors uppercase">
                            PESERTA {user.jenjang}
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-4">
                {/* Search - Hidden on mobile */}
                <div className="hidden md:flex relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                    <input
                        type="search"
                        placeholder="Cari data..."
                        className="h-10 w-48 lg:w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 pl-10 pr-4 text-sm outline-none focus:ring-4 focus:ring-blue-100 dark:focus:ring-blue-900/20 focus:bg-white dark:focus:bg-slate-900 focus:border-blue-400 transition-all font-medium"
                    />
                </div>

                <div className="flex items-center gap-1.5 md:gap-3">
                    <ModeToggle />

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="relative h-10 w-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                                <Bell className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                                {unreadCount > 0 && (
                                    <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900" />
                                )}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-80 rounded-2xl p-0 overflow-hidden shadow-2xl border-slate-200 dark:border-slate-800">
                            <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                <h3 className="font-black text-xs text-slate-900 dark:text-white uppercase tracking-widest">Informasi</h3>
                                {unreadCount > 0 && <Badge className="bg-blue-600">Info Baru</Badge>}
                            </div>
                            <div className="max-h-[350px] overflow-auto">
                                {notifications.length > 0 ? (
                                    notifications.map((n, i) => (
                                        <DropdownMenuItem
                                            key={i}
                                            onSelect={() => {
                                                void handleMarkAsRead(n.id)
                                            }}
                                            className="p-4 focus:bg-blue-50 dark:focus:bg-blue-900/10 cursor-pointer border-b last:border-0 border-slate-100 dark:border-slate-800 flex gap-4 items-start"
                                        >
                                            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${n.is_read ? "bg-slate-100 dark:bg-slate-800 text-slate-500" : "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"}`}>
                                                {n.is_read ? <CheckCheck className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-sm text-slate-900 dark:text-white leading-tight mb-1 truncate">{n.title || "Update Pendaftaran"}</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{n.content || "Informasi baru mengenai pendaftaran."}</p>
                                                <p className="mt-1 text-[10px] font-medium text-slate-400 flex items-center gap-1">
                                                    <Clock3 className="h-3 w-3" />
                                                    {formatNotificationTime(n.created_at)}
                                                </p>
                                            </div>
                                        </DropdownMenuItem>
                                    ))
                                ) : (
                                    <div className="p-8 text-center text-slate-400">
                                        <Bell className="h-10 w-10 mx-auto mb-3 opacity-20" />
                                        <p className="text-sm font-medium italic">Tidak ada info baru</p>
                                    </div>
                                )}
                            </div>
                            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800">
                                <div className="flex gap-2">
                                    <Button
                                        variant="ghost"
                                        className="w-full justify-center h-10 rounded-xl text-blue-600 font-bold text-xs uppercase tracking-wider"
                                        onClick={handleMarkAllAsRead}
                                        disabled={unreadCount === 0}
                                    >
                                        Tandai Dibaca
                                    </Button>
                                    <Button asChild variant="ghost" className="w-full justify-center h-10 rounded-xl text-blue-600 font-bold text-xs uppercase tracking-wider">
                                        <Link href="/dashboard/status">Lihat Status</Link>
                                    </Button>
                                </div>
                            </div>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-11 gap-3 rounded-2xl px-2 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 transition-all">
                                <div className="flex flex-col items-end text-right hidden sm:flex">
                                    <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-tighter leading-none mb-1">
                                        Peserta {user.jenjang}
                                    </span>
                                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[120px]">{user.nik}</span>
                                </div>
                                <Avatar className="h-9 w-9 border-2 border-white dark:border-slate-800 shadow-sm ring-1 ring-slate-100 dark:ring-slate-800">
                                    <AvatarImage src={`https://avatar.vercel.sh/${user.nik}.png`} />
                                    <AvatarFallback className="bg-blue-600 text-white font-black text-xs">{user.nik.substring(0, 2)}</AvatarFallback>
                                </Avatar>
                                <ChevronDown className="h-4 w-4 text-slate-400 hidden sm:block" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-64 rounded-2xl p-2 shadow-2xl border-slate-200 dark:border-slate-800">
                            <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl mb-2 flex items-center gap-3">
                                <div className="h-10 w-10 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black text-sm">
                                    {user.nik.substring(0, 2)}
                                </div>
                                <div className="min-w-0">
                                    <p className="font-bold text-sm text-slate-900 dark:text-white truncate">NIK: {user.nik}</p>
                                    <p className="text-[10px] font-medium text-slate-500 truncate dark:text-slate-400">Tahun Ajaran 2025/2026</p>
                                </div>
                            </div>
                            <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800 mx-2" />
                            <DropdownMenuItem asChild className="rounded-xl h-11 focus:bg-blue-50 dark:focus:bg-blue-900/10 cursor-pointer">
                                <Link href="/dashboard/data-diri" className="flex items-center gap-3 w-full">
                                    <User className="h-4 w-4 text-slate-500" />
                                    <span className="font-bold text-xs text-slate-700 dark:text-slate-300">Profil Peserta</span>
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild className="rounded-xl h-11 focus:bg-blue-50 dark:focus:bg-blue-900/10 cursor-pointer">
                                <Link href="/dashboard/ubah-password" className="flex items-center gap-3 w-full">
                                    <Settings className="h-4 w-4 text-slate-500" />
                                    <span className="font-bold text-xs text-slate-700 dark:text-slate-300">Ubah Password</span>
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800 mx-2" />
                            <DropdownMenuItem
                                onClick={handleLogout}
                                className="rounded-xl h-11 focus:bg-red-50 dark:focus:bg-red-950 text-red-600 focus:text-red-700 cursor-pointer"
                            >
                                <div className="flex items-center gap-3 w-full">
                                    <LogOut className="h-4 w-4" />
                                    <span className="font-bold text-xs uppercase tracking-widest">Keluar Akun</span>
                                </div>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </header>
    )
}
