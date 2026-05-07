"use client";

import { useState, useEffect } from "react";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import { AdminLayout } from "@/components/admin/admin-layout";
import { getApiUrl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, Video, Trash2, CheckCircle2, AlertTriangle, PlayCircle } from "lucide-react";

export default function ManageGreetingPage() {
    const { token } = useAdminAuth();
    const [videoUrl, setVideoUrl] = useState("");
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState("");

    useEffect(() => {
        loadSettings();
    }, [token]);

    const loadSettings = async () => {
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/settings"), {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                if (data.data?.greeting_video_url) {
                    setVideoUrl(data.data.greeting_video_url);
                }
            }
        } catch (error) {
            console.error("Error loading settings:", error);
        }
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        setMessage("");
        try {
            const formData = new FormData();
            formData.append("file", file);

            const res = await fetch(getApiUrl("api/v1/admin/super/settings/video"), {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                body: formData,
            });

            if (res.ok) {
                const data = await res.json();
                setVideoUrl(data.url);
                setMessage("✅ Video berhasil diunggah!");
            } else {
                const err = await res.json();
                setMessage("❌ Gagal unggah: " + err.message);
            }
        } catch (error) {
            setMessage("❌ Terjadi kesalahan saat unggah");
        } finally {
            setUploading(false);
        }
    };

    const handleSaveUrl = async () => {
        setLoading(true);
        setMessage("");
        try {
            const res = await fetch(getApiUrl("api/v1/admin/super/settings"), {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ greeting_video_url: videoUrl }),
            });

            if (res.ok) {
                setMessage("✅ URL Video berhasil disimpan!");
            } else {
                const err = await res.json();
                setMessage("❌ Gagal simpan: " + err.message);
            }
        } catch (error) {
            setMessage("❌ Terjadi kesalahan saat simpan");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm("Hapus video sambutan?")) return;
        setVideoUrl("");
        try {
            await fetch(getApiUrl("api/v1/admin/super/settings"), {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ greeting_video_url: "" }),
            });
            setMessage("✅ Video berhasil dihapus!");
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <AdminLayout title="Kelola Video Sambutan" description="Upload atau atur video sambutan di halaman utama">
            <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Video Sambutan</h1>
                        <p className="text-sm text-muted-foreground mt-1">
                            Video ini akan muncul secara otomatis saat pengunjung membuka halaman utama.
                        </p>
                    </div>
                </div>

                {message && (
                    <div className={`p-4 rounded-lg flex items-center gap-3 ${message.includes("✅") ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
                        {message.includes("✅") ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
                        <span>{message.replace(/^[✅❌]\s*/, "")}</span>
                    </div>
                )}

                <div className="grid gap-6 md:grid-cols-2">
                    {/* Form Upload/Input */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Pengaturan Video</CardTitle>
                            <CardDescription>Pilih file video atau masukkan URL video (YouTube/Langsung)</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label>Upload Video Baru (.mp4, .webm)</Label>
                                <div className="flex gap-2">
                                    <div className="relative flex-1">
                                        <Input
                                            type="file"
                                            accept="video/*"
                                            onChange={handleUpload}
                                            className="hidden"
                                            id="video-upload"
                                            disabled={uploading}
                                        />
                                        <Label
                                            htmlFor="video-upload"
                                            className="flex items-center justify-center gap-2 h-10 px-4 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors"
                                        >
                                            <Upload className={`h-4 w-4 ${uploading ? "animate-bounce" : ""}`} />
                                            {uploading ? "Mengunggah..." : "Pilih File Video"}
                                        </Label>
                                    </div>
                                </div>
                                <p className="text-[10px] text-muted-foreground">Maksimal 50MB. Disarankan durasi pendek.</p>
                            </div>

                            <div className="relative py-2 text-center">
                                <span className="bg-white px-2 text-xs text-muted-foreground uppercase">Atau masukkan URL</span>
                                <div className="absolute inset-x-0 top-1/2 -z-10 border-t border-slate-300"></div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="video_url">URL Video</Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="video_url"
                                        value={videoUrl}
                                        onChange={(e) => setVideoUrl(e.target.value)}
                                        placeholder="https://www.youtube.com/watch?v=... atau link file .mp4"
                                    />
                                    <Button onClick={handleSaveUrl} disabled={loading || !videoUrl}>
                                        Simpan
                                    </Button>
                                </div>
                            </div>

                            {videoUrl && (
                                <div className="pt-4 border-t">
                                    <Button variant="outline" className="w-full text-red-600 border-red-200 hover:bg-red-50" onClick={handleDelete}>
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        Hapus Video
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Preview */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Preview</CardTitle>
                            <CardDescription>Tampilan video yang akan muncul di halaman utama</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {videoUrl ? (
                                <div className="rounded-xl overflow-hidden bg-slate-100 border aspect-video flex items-center justify-center relative group">
                                    {videoUrl.includes("youtube.com") || videoUrl.includes("youtu.be") ? (
                                        <iframe
                                            className="w-full h-full"
                                            src={`https://www.youtube.com/embed/${getYouTubeID(videoUrl)}`}
                                            title="Video Preview"
                                            allowFullScreen
                                        ></iframe>
                                    ) : (
                                        <video controls className="w-full h-full">
                                            <source src={videoUrl} />
                                            Your browser does not support the video tag.
                                        </video>
                                    )}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-dashed border-slate-300 aspect-video flex flex-col items-center justify-center text-muted-foreground bg-slate-100">
                                    <Video className="h-10 w-10 mb-2 opacity-20" />
                                    <p className="text-sm">Belum ada video yang diset</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Instructions */}
                <Card className="bg-blue-50 border-blue-200">
                    <CardContent className="pt-6">
                        <div className="flex gap-3">
                            <PlayCircle className="h-5 w-5 text-blue-600 mt-0.5" />
                            <div className="text-sm text-blue-800">
                                <p className="font-semibold mb-1">Tips Video Sambutan</p>
                                <ul className="list-discrete list-inside space-y-1 opacity-90">
                                    <li>Gunakan video dengan orientasi landscape (16:9).</li>
                                    <li>Untuk video YouTube, pastikan video tersebut bersifat publik/unlisted.</li>
                                    <li>Video akan muncul otomatis dalam pop-up modal saat pengunjung pertama kali membuka website.</li>
                                </ul>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AdminLayout>
    );
}

function getYouTubeID(url: string) {
    const regExp = /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : "";
}
