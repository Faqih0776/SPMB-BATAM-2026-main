"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { getApiUrl } from "@/lib/api";

interface TimelineEntry {
    id: number;
    tanggal: string;
    judul: string;
    deskripsi: string;
    status: "done" | "active" | "upcoming";
    urutan: number;
}

interface RequirementEntry {
    id: number;
    judul: string;
    deskripsi: string;
    icon: string;
    urutan: number;
    is_active: boolean;
}

interface FlowEntry {
    id: number;
    langkah: number;
    judul: string;
    deskripsi: string;
    urutan: number;
}

interface FaqEntry {
    id: number;
    pertanyaan: string;
    jawaban: string;
    kategori: string;
    urutan: number;
    is_active: boolean;
}

interface JuknisEntry {
    id: number;
    judul: string;
    deskripsi: string;
    file_url?: string;
    kategori: string;
    urutan: number;
    is_active: boolean;
}

interface InformationEntry {
    id: number;
    judul: string;
    konten: string;
    image_url?: string;
    video_url?: string;
    urutan: number;
    is_active: boolean;
    created_at: string;
}

interface VideoTutorialEntry {
    id: number;
    judul: string;
    deskripsi: string;
    video_url: string;
    thumbnail?: string;
    urutan: number;
    is_active: boolean;
}

interface SystemSettings {
    site_name: string;
    site_description: string;
    current_year: string;
    allow_multiple_choices?: boolean;
    max_school_choices?: number;
    enable_pilihan3?: boolean;
    navbar_logo: string;
    footer_logo: string;
    sidebar_logo: string;
    admin_logo: string;
    login_logo: string;
    text_navbar: string;
    text_footer: string;
    copyright: string;
    running_text: string;
    facebook_url: string;
    instagram_url: string;
    youtube_url: string;
    email_url: string;
    website_url: string;
    about_us: string;
    contact_info: string;
    greeting_video_url: string;
    privacy_url?: string;
    terms_url?: string;
    faq_url?: string;
    privacy_content?: string;
    terms_content?: string;
    registration_open: boolean;
    registration_start?: string;
    registration_end?: string;
    announcement_open?: boolean;
    maintenance_mode?: boolean;
    maintenance_message?: string;
    enable_captcha?: boolean;
    registration_cutoff_date?: string;
    sd_min_age_years?: number;
    sd_priority_age_years?: number;
    sd_special_min_months?: number;
    smp_max_age_years?: number;
    age_validation_enabled?: boolean;
    allow_age_override?: boolean;
    // CMS Data
    timeline: TimelineEntry[];
    requirements: RequirementEntry[];
    flows: FlowEntry[];
    faqs: FaqEntry[];
    juknis: JuknisEntry[];
    informations: InformationEntry[];
    videoTutorials: VideoTutorialEntry[];
}

interface SystemSettingsContextType {
    settings: SystemSettings | null;
    loading: boolean;
    refreshSettings: () => Promise<void>;
}

const SystemSettingsContext = createContext<SystemSettingsContextType | undefined>(undefined);

export function SystemSettingsProvider({ children }: { children: ReactNode }) {
    const [settings, setSettings] = useState<SystemSettings | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchAllData = async () => {
        try {
            // Fetch settings
            const settingsRes = await fetch(getApiUrl("api/v1/info/settings"));
            let settingsData = {};
            if (settingsRes.ok) {
                const data = await settingsRes.json();
                if (data.status) {
                    // Enforce defaults for legal content if empty
                    const s = data.data;
                    if (!s.privacy_content) {
                        s.privacy_content = "Kebijakan Privasi SPMB Kota Batam\n\nSistem Penerimaan Peserta Didik Baru (SPMB) Kota Batam berkomitmen untuk melindungi dan menghormati privasi Anda. Halaman ini menjelaskan bagaimana kami mengumpulkan, menggunakan, dan melindungi data pribadi Anda.\n\n1. Pengumpulan Informasi\nKami mengumpulkan data pribadi yang Anda berikan saat melakukan pendaftaran, seperti Nama Lengkap, NIK, Alamat, Nomor HP, dan data akademik.\n\n2. Penggunaan Informasi\nData yang dikumpulkan hanya digunakan untuk proses seleksi penerimaan murid baru di sekolah-sekolah di bawah naungan Dinas Pendidikan Kota Batam.\n\n3. Keamanan Data\nKami menggunakan protokol keamanan standar untuk memastikan data Anda aman dari akses yang tidak sah.";
                    }
                    if (!s.terms_content) {
                        s.terms_content = "Syarat & Ketentuan Pendaftaran SPMB Kota Batam\n\nDengan menggunakan sistem pendaftaran SPMB Kota Batam, Anda setuju untuk mematuhi syarat dan ketentuan berikut:\n\n1. Keaslian Data\nPendaftar wajib memberikan data yang jujur dan akurat. Pemalsuan dokumen atau data dapat mengakibatkan pembatalan pendaftaran dan kelulusan.\n\n2. Batas Waktu\nPendaftaran harus dilakukan dalam rentang waktu yang telah ditentukan dalam jadwal resmi.\n\n3. Keputusan Final\nHasil seleksi yang diumumkan oleh panitia bersifat final dan tidak dapat diganggu gugat.";
                    }
                    settingsData = s;
                }
            }

            // Fetch timeline
            const timelineRes = await fetch(getApiUrl("api/v1/info/timeline"));
            let timelineData = [];
            if (timelineRes.ok) {
                const data = await timelineRes.json();
                timelineData = data.data;
            }

            // Fetch requirements
            const requirementsRes = await fetch(getApiUrl("api/v1/info/requirements"));
            let requirementsData = [];
            if (requirementsRes.ok) {
                const data = await requirementsRes.json();
                requirementsData = data.data;
            }

            // Fetch flows
            const flowsRes = await fetch(getApiUrl("api/v1/info/flow"));
            let flowsData = [];
            if (flowsRes.ok) {
                const data = await flowsRes.json();
                flowsData = data.data;
            }

            // Fetch faq
            const faqRes = await fetch(getApiUrl("api/v1/info/faq"));
            let faqData = [];
            if (faqRes.ok) {
                const data = await faqRes.json();
                faqData = data.data;
            }

            // Fetch juknis
            const juknisRes = await fetch(getApiUrl("api/v1/info/juknis"));
            let juknisData = [];
            if (juknisRes.ok) {
                const data = await juknisRes.json();
                juknisData = data.data;
            }
            
            // Fetch information
            const infoRes = await fetch(getApiUrl("api/v1/info/information"));
            let infoData = [];
            if (infoRes.ok) {
                const data = await infoRes.json();
                infoData = data.data;
            }
            
            // Fetch video tutorial
            const videoRes = await fetch(getApiUrl("api/v1/info/video-tutorial"));
            let videoData = [];
            if (videoRes.ok) {
                const data = await videoRes.json();
                videoData = data.data;
            }

            setSettings({
                ...settingsData,
                timeline: timelineData,
                requirements: requirementsData,
                flows: flowsData,
                faqs: faqData,
                juknis: juknisData,
                informations: infoData,
                videoTutorials: videoData
            } as SystemSettings);

        } catch (error) {
            console.error("Error fetching system data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAllData();
    }, []);

    return (
        <SystemSettingsContext.Provider value={{ settings, loading, refreshSettings: fetchAllData }}>
            {children}
        </SystemSettingsContext.Provider>
    );
}

export function useSystemSettings() {
    const context = useContext(SystemSettingsContext);
    if (context === undefined) {
        throw new Error("useSystemSettings must be used within a SystemSettingsProvider");
    }
    return context;
}
