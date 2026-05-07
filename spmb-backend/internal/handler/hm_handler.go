package handler

import (
	"html/template"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/repository"
)

// HmHandler adalah handler untuk halaman publik
type HmHandler struct {
	pesertaRepo   repository.PesertaRepository
	sekolahRepo   repository.SekolahRepository
	jalurRepo     repository.JalurRepository
	kelurahanRepo repository.KelurahanRepository
	masterRepo    repository.MasterRepository
}

// NewHmHandler membuat HmHandler baru
func NewHmHandler(
	pesertaRepo repository.PesertaRepository,
	sekolahRepo repository.SekolahRepository,
	jalurRepo repository.JalurRepository,
	kelurahanRepo repository.KelurahanRepository,
	masterRepo repository.MasterRepository,
) *HmHandler {
	return &HmHandler{
		pesertaRepo:   pesertaRepo,
		sekolahRepo:   sekolahRepo,
		jalurRepo:     jalurRepo,
		kelurahanRepo: kelurahanRepo,
		masterRepo:    masterRepo,
	}
}

// Homepage menampilkan halaman depan engine
// GET /
func (h *HmHandler) Homepage(c *gin.Context) {
	tmpl := `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
    <meta charset="utf-8"/>
    <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
    <title>Tegar-Aja Infrastructure | SPMB Engine</title>
    <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
    <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet"/>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet"/>
    <script id="tailwind-config">
        tailwind.config = {
            darkMode: "class",
            theme: {
                extend: {
                    colors: {
                        "primary": "#0f1729",
                        "background-light": "#f6f7f8",
                        "background-dark": "#020617",
                    },
                    fontFamily: {
                        "display": ["Inter"]
                    },
                    borderRadius: {"DEFAULT": "0.25rem", "lg": "0.5rem", "xl": "0.75rem", "full": "9999px"},
                },
            },
        }
    </script>
    <style>
        body { font-family: 'Inter', sans-serif; }
        .service-mesh-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
            gap: 0.5rem;
        }
        .status-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #2c2f35; border-radius: 10px; }
    </style>
</head>
<body class="bg-background-light dark:bg-background-dark text-slate-900 dark:text-slate-100 font-display transition-colors duration-200">
    <div class="flex h-screen overflow-hidden">
        <!-- Main Content Area -->
        <main class="flex-1 flex flex-col overflow-hidden">
            <!-- Top Header Bar -->
            <header class="h-16 flex items-center justify-between px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-primary/50 backdrop-blur-md z-10">
                <div class="flex items-center gap-6">
                    <div class="p-1.5 bg-indigo-500 rounded text-white">
                        <span class="material-symbols-outlined text-xl">monitoring</span>
                    </div>
                    <h1 class="text-md font-bold tracking-tight">SPMB NOC v2</h1>
                    <div class="h-4 w-px bg-slate-200 dark:bg-slate-800 ml-2"></div>
                    <div class="flex items-center gap-2 ml-4">
                        <span class="text-slate-400 text-xs uppercase tracking-widest font-bold">Deployment:</span>
                        <button class="px-3 py-1 text-[10px] font-bold rounded-md bg-white dark:bg-slate-700 shadow-sm">Production</button>
                    </div>
                </div>
                <div class="flex items-center gap-6">
                    <div class="flex items-center gap-2">
                        <span class="status-dot bg-emerald-500 animate-pulse"></span>
                        <span class="text-xs font-semibold text-emerald-500 uppercase tracking-tighter">Gateway System Online</span>
                    </div>
                    <div class="h-4 w-px bg-slate-200 dark:bg-slate-800"></div>
                    <div class="flex items-center gap-4 text-slate-400">
                        <span class="material-symbols-outlined text-xl cursor-pointer hover:text-white transition-colors">terminal</span>
                        <span class="material-symbols-outlined text-xl cursor-pointer hover:text-white transition-colors">notifications</span>
                        <div class="bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest">Batam-Node-01</div>
                    </div>
                </div>
            </header>

            <!-- Dashboard Content -->
            <div class="flex-1 overflow-y-auto p-8 bg-background-light dark:bg-background-dark custom-scrollbar">
                <!-- KPI Scorecards -->
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                    <div class="bg-white dark:bg-primary/40 border border-slate-200 dark:border-slate-800 p-5 rounded-xl">
                        <div class="flex justify-between items-start mb-2">
                            <span class="text-slate-500 text-xs font-semibold uppercase tracking-wider">System Health</span>
                            <span class="material-symbols-outlined text-emerald-500 text-sm">check_circle</span>
                        </div>
                        <div class="flex items-baseline gap-2">
                            <h3 class="text-2xl font-bold">99.99<span class="text-slate-500 text-lg">%</span></h3>
                        </div>
                    </div>
                    <div class="bg-white dark:bg-primary/40 border border-slate-200 dark:border-slate-800 p-5 rounded-xl">
                        <div class="flex justify-between items-start mb-2">
                            <span class="text-slate-500 text-xs font-semibold uppercase tracking-wider">API Latency</span>
                            <span class="material-symbols-outlined text-amber-500 text-sm">timer</span>
                        </div>
                        <div class="flex items-baseline gap-2">
                            <h3 class="text-2xl font-bold">24ms</h3>
                        </div>
                    </div>
                    <div class="bg-white dark:bg-primary/40 border border-slate-200 dark:border-slate-800 p-5 rounded-xl">
                        <div class="flex justify-between items-start mb-2">
                            <span class="text-slate-500 text-xs font-semibold uppercase tracking-wider">Database Sync</span>
                            <span class="material-symbols-outlined text-emerald-500 text-sm">database</span>
                        </div>
                        <div class="flex items-baseline gap-2">
                            <h3 class="text-2xl font-bold">Active</h3>
                        </div>
                    </div>
                    <div class="bg-white dark:bg-primary/40 border border-slate-200 dark:border-slate-800 p-5 rounded-xl">
                        <div class="flex justify-between items-start mb-2">
                            <span class="text-slate-500 text-xs font-semibold uppercase tracking-wider">MesaMeow API</span>
                            <span class="material-symbols-outlined text-emerald-500 text-sm">chat</span>
                        </div>
                        <div class="flex items-baseline gap-2">
                            <h3 class="text-2xl font-bold">Connected</h3>
                        </div>
                    </div>
                </div>

                <!-- Main Layout Grid -->
                <div class="grid grid-cols-12 gap-6">
                    <div class="col-span-12 lg:col-span-8 space-y-6">
                        <div class="bg-white dark:bg-primary/20 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                            <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-primary/30">
                                <h2 class="text-sm font-bold flex items-center gap-2 uppercase tracking-widest text-slate-400">
                                    <span class="material-symbols-outlined text-sm">grid_view</span>
                                    Service Mesh Topology
                                </h2>
                            </div>
                            <div class="p-6">
                                <div class="mb-6">
                                    <h3 class="text-[11px] font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                                        Core Middlewares <span class="h-px flex-1 bg-slate-800"></span>
                                    </h3>
                                    <div class="service-mesh-grid">
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <span class="status-dot bg-emerald-500 mb-2 block"></span>
                                            <p class="text-xs font-bold truncate">Auth-Interceptor</p>
                                            <p class="text-[9px] text-slate-500">0.4ms overhead</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <span class="status-dot bg-emerald-500 mb-2 block"></span>
                                            <p class="text-xs font-bold truncate">CORS-Manager</p>
                                            <p class="text-[9px] text-slate-500">Whitelist: OK</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <span class="status-dot bg-emerald-500 mb-2 block"></span>
                                            <p class="text-xs font-bold truncate">Logger-Zap</p>
                                            <p class="text-[9px] text-slate-500">Buffer: 4k</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <span class="status-dot bg-emerald-500 mb-2 block"></span>
                                            <p class="text-xs font-bold truncate">Limiter-IP</p>
                                            <p class="text-[9px] text-slate-500">100 req/s cap</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <span class="status-dot bg-emerald-500 mb-2 block"></span>
                                            <p class="text-xs font-bold truncate">Gorm-Hook</p>
                                            <p class="text-[9px] text-slate-500">Auto-Reflect</p>
                                        </div>
                                    </div>
                                </div>
                                <div class="mb-6">
                                    <h3 class="text-[11px] font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                                        Functional Controllers <span class="h-px flex-1 bg-slate-800"></span>
                                    </h3>
                                    <div class="service-mesh-grid">
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <p class="text-xs font-bold truncate">Peserta-Ctrl</p>
                                            <p class="text-[9px] text-slate-500 font-mono">/api/v1/peserta</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <p class="text-xs font-bold truncate">Auth-Ctrl</p>
                                            <p class="text-[9px] text-slate-500 font-mono">/api/v1/login</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <p class="text-xs font-bold truncate">Cetak-Ctrl</p>
                                            <p class="text-[9px] text-slate-500 font-mono">/api/v1/cetak</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <p class="text-xs font-bold truncate">Info-Ctrl</p>
                                            <p class="text-[9px] text-slate-500 font-mono">/api/v1/info</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded">
                                            <p class="text-xs font-bold truncate">WA-Notif-Relay</p>
                                            <p class="text-[9px] text-slate-500">MesaMeow Eng.</p>
                                        </div>
                                        <div class="p-3 border border-emerald-500/20 bg-emerald-500/5 rounded text-emerald-400">
                                            <p class="text-xs font-bold truncate">GORM-ORM</p>
                                            <p class="text-[9px] text-slate-500">MySQL Primary-01</p>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <h3 class="text-[11px] font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
                                        Infrastructure Layer <span class="h-px flex-1 bg-slate-800"></span>
                                    </h3>
                                    <div class="flex gap-3">
                                        <div class="px-4 py-3 bg-slate-800/50 rounded-lg flex items-center gap-3 border border-slate-700">
                                            <span class="material-symbols-outlined text-indigo-400">database</span>
                                            <div>
                                                <p class="text-xs font-bold">Primary DB</p>
                                                <p class="text-[10px] text-slate-500">MySQL Connection Pool: 50</p>
                                            </div>
                                        </div>
                                        <div class="px-4 py-3 bg-slate-800/50 rounded-lg flex items-center gap-3 border border-slate-700">
                                            <span class="material-symbols-outlined text-indigo-400">cloud_upload</span>
                                            <div>
                                                <p class="text-xs font-bold">Minio S3</p>
                                                <p class="text-[10px] text-slate-500">Object Storage: Batam-IX</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-span-12 lg:col-span-4 space-y-6">
                        <div class="bg-white dark:bg-primary/20 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                            <h2 class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Traffic Ingress</h2>
                            <div class="flex items-center justify-center py-6">
                                <div class="relative w-40 h-40 flex items-center justify-center">
                                    <svg class="w-full h-full transform -rotate-90">
                                        <circle class="text-slate-800" cx="80" cy="80" fill="transparent" r="70" stroke="currentColor" stroke-width="10"></circle>
                                        <circle id="ingress-gauge" class="text-indigo-500 transition-all duration-1000" cx="80" cy="80" fill="transparent" r="70" stroke="currentColor" stroke-dasharray="439.8" stroke-dashoffset="44" stroke-width="10" stroke-linecap="round"></circle>
                                    </svg>
                                    <div class="absolute inset-0 flex flex-col items-center justify-center">
                                        <span id="ingress-value" class="text-2xl font-bold">1.2k</span>
                                        <span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Req / Sec</span>
                                    </div>
                                </div>
                            </div>
                            <div class="grid grid-cols-2 gap-3">
                                <div class="p-3 bg-slate-800/40 rounded-lg border border-slate-700">
                                    <p class="text-[10px] text-slate-500 uppercase">Success Rate</p>
                                    <p id="success-rate" class="text-lg font-bold text-emerald-500">99.9%</p>
                                </div>
                                <div class="p-3 bg-slate-800/40 rounded-lg border border-slate-700">
                                    <p class="text-[10px] text-slate-500 uppercase">Latency</p>
                                    <p id="avg-latency" class="text-lg font-bold text-amber-500">24ms</p>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        </main>
    </div>
    <script>
        function updateStats() {
            const rps = (Math.random() * (1.5 - 0.8) + 0.8).toFixed(1);
            const latency = Math.floor(Math.random() * (35 - 18) + 18);
            const success = (99.8 + Math.random() * 0.15).toFixed(2);
            
            const gauge = document.getElementById('ingress-gauge');
            const val = document.getElementById('ingress-value');
            const lat = document.getElementById('avg-latency');
            const scs = document.getElementById('success-rate');

            val.innerText = rps + 'k';
            lat.innerText = latency + 'ms';
            scs.innerText = success + '%';

            // Calculate dashoffset (0 to 439.8)
            // 2k max = 439.8 * (1 - rps/2)
            const offset = 439.8 * (1 - (rps / 2.5));
            gauge.style.strokeDashoffset = offset;
        }

        setInterval(updateStats, 2000);
        updateStats();
    </script>
</body>
</html>`

	c.Header("Content-Type", "text/html")
	c.Data(http.StatusOK, "text/html; charset=utf-8", []byte(tmpl))
}

// DasarHukum menampilkan halaman dasar hukum
// GET /dasar-hukum
func (h *HmHandler) DasarHukum(c *gin.Context) {
	tmpl := `<!DOCTYPE html>
<html lang="id">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Dasar Hukum - SPMB Kota Batam</title>
	<style>
		body { font-family: Arial, sans-serif; line-height: 1.8; max-width: 900px; margin: 0 auto; padding: 20px; }
		h1 { color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 10px; }
		h2 { color: #1e40af; margin-top: 30px; }
		ul { margin: 10px 0 10px 30px; }
		li { margin: 10px 0; }
		.back { margin-bottom: 20px; }
		.back a { color: #2563eb; text-decoration: none; }
		.back a:hover { text-decoration: underline; }
	</style>
</head>
<body>
	<div class="back">
		<a href="/">&larr; Kembali ke Beranda</a>
	</div>
	<h1>Dasar Hukum</h1>
	<p>Pelaksanaan Sistem Penerimaan Murid Baru (SPMB) Kota Batam Tahun Ajaran 2025/2026 didasari oleh:</p>

	<h2>1. Undang-Undang Republik Indonesia Nomor 20 Tahun 2003</h2>
	<p>tentang Sistem Pendidikan Nasional</p>

	<h2>2. Undang-Undang Republik Indonesia Nomor 14 Tahun 2005</h2>
	<p>tentang Guru dan Dosen</p>

	<h2>3>Peraturan Pemerintah Republik Indonesia Nomor 17 Tahun 2010</h2>
	<p>tentang Pengelolaan dan Penyelenggaraan Pendidikan</p>

	<h2>4. Peraturan Menteri Pendidikan dan Kebudayaan Republik Indonesia</h2>
	<ul>
		<li>Nomor 1 Tahun 2021 tentang Penerimaan Peserta Didik Baru</li>
		<li>Nomor 44 Tahun 2019 tentang Penerimaan Peserta Didik Baru</li>
		<li>Nomor 15 Tahun 2018 tentang Penerimaan Peserta Didik Baru</li>
	</ul>

	<h2>5. Peraturan Menteri Dalam Negeri</h2>
	<p>tentang Pedoman Penyusunan APBD</p>

	<h2>6. Peraturan Daerah Kota Batam</h2>
	<ul>
		<li>tentang Penyelenggaraan Pendidikan</li>
		<li>tentang Rencana Pembangunan Jangka Panjang Daerah</li>
	</ul>

	<h2>7. Peraturan Walikota Batam</h2>
	<p>tentang Petunjuk Pelaksanaan Penerimaan Peserta Didik Baru</p>

	<br><br>
	<p><strong>Dinas Pendidikan Kota Batam</strong><br>
	Tahun 2025</p>
</body>
</html>`

	t, _ := template.New("dasar-hukum").Parse(tmpl)
	c.Header("Content-Type", "text/html")
	t.Execute(c.Writer, nil)
}

// Persyaratan menampilkan halaman persyaratan
// GET /persyaratan
func (h *HmHandler) Persyaratan(c *gin.Context) {
	jenjang := c.DefaultQuery("jenjang", "SD")
	_ = jenjang // Not used in this page but kept for consistency

	tmpl := `<!DOCTYPE html>
<html lang="id">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Persyaratan - SPMB Kota Batam</title>
	<style>
		body { font-family: Arial, sans-serif; line-height: 1.8; max-width: 900px; margin: 0 auto; padding: 20px; }
		h1 { color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 10px; }
		h2 { color: #1e40af; margin-top: 30px; }
		.section { background: #f9fafb; padding: 20px; margin: 20px 0; border-radius: 8px; border-left: 4px solid #2563eb; }
		ul { margin: 10px 0 10px 30px; }
		li { margin: 10px 0; }
		.note { background: #fef3c7; padding: 15px; border-radius: 5px; margin: 20px 0; }
		.note strong { color: #92400e; }
		.back { margin-bottom: 20px; }
		.back a { color: #2563eb; text-decoration: none; }
	</style>
</head>
<body>
	<div class="back">
		<a href="/">&larr; Kembali ke Beranda</a>
	</div>
	<h1>Persyaratan Pendaftaran</h1>
	<p>Persyaratan pendaftaran SPMB Kota Batam Tahun Ajaran 2025/2026</p>

	<div class="section">
		<h2>I. Persyaratan Umum</h2>
		<ul>
			<li>Warga Negara Indonesia (WNI)</li>
			<li>Sehat jasmani dan rohani</li>
			<li>Berkelakuan baik</li>
			<li>Tidak bertato/bertindik bagi peserta didik laki-laki</li>
		</ul>
	</div>

	<div class="section">
		<h2>II. Persyaratan Khusus</h2>

		<h3>A. Sekolah Dasar (SD)</h3>
		<ul>
			<li>Berusia minimal 6 tahun pada 1 Juli 2025</li>
			<li>Berusia maksimal 12 tahun pada 1 Juli 2025</li>
			<li>Memiliki Kartu Keluarga (KK)</li>
			<li>Memiliki Akta Kelahiran</li>
			<li>Memiliki NIK yang valid (16 digit)</li>
		</ul>

		<h3>B. Sekolah Menengah Pertama (SMP)</h3>
		<ul>
			<li>Berusia minimal 12 tahun pada 1 Juli 2025</li>
			<li>Berusia maksimal 15 tahun pada 1 Juli 2025</li>
			<li>Memiliki ijazah SD/MI atau yang sederajat</li>
			<li>Memiliki Kartu Keluarga (KK)</li>
			<li>Memiliki NIK yang valid (16 digit)</li>
		</ul>
	</div>

	<div class="section">
		<h2>III. Berkas yang Diperlukan</h2>
		<ul>
			<li>Scan Kartu Keluarga (KK)</li>
			<li>Scan Akta Kelahiran</li>
			<li>Scan Raport 5 semester terakhir (untuk SMP)</li>
			<li>Pas foto 3x4 (latar belakang merah)</li>
			<li>Scan Kartu Indonesia Pintar (KIP/PKH) jika ada</li>
			<li>Scan Kartu Jakarta Pintar (KJP) jika ada</li>
		</ul>
	</div>

	<div class="section">
		<h2>IV. Jalur Pendaftaran</h2>
		<ul>
			<li><strong>Zonasi:</strong> Berdasarkan domisili dalam wilayah zonasi sekolah</li>
			<li><strong>Afirmasi:</strong> Bagi peserta dari keluarga kurang mampu (KIP/PKH)</li>
			<li><strong>Mutasi:</strong> Bagi peserta yang orang tuanya mutasi kerja</li>
			<li><strong>Prestasi:</strong> Bagi peserta dengan prestasi akademik/non-akademik</li>
		</ul>
	</div>

	<div class="note">
		<strong>Catatan:</strong>
		<ul>
			li>Semua berkas harus dalam format PDF atau JPG dengan ukuran maksimal 2MB</li>
			<li>Data yang sudah diinput tidak dapat diubah</li>
			<li>Peserta hanya dapat memilih maksimal 2 sekolah</li>
			<li>Keputusan panitia tidak dapat diganggu gugat</li>
		</ul>
	</div>
</body>
</html>`

	t, _ := template.New("persyaratan").Parse(tmpl)
	c.Header("Content-Type", "text/html")
	t.Execute(c.Writer, nil)
}

// Jadwal menampilkan halaman jadwal
// GET /jadwal
func (h *HmHandler) Jadwal(c *gin.Context) {
	jenjang := c.DefaultQuery("jenjang", "SD")
	_ = jenjang // Not used in this page but kept for consistency

	tmpl := `<!DOCTYPE html>
<html lang="id">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Jadwal - SPMB Kota Batam</title>
	<style>
		body { font-family: Arial, sans-serif; line-height: 1.8; max-width: 900px; margin: 0 auto; padding: 20px; }
		h1 { color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 10px; }
		table { width: 100%; border-collapse: collapse; margin: 20px 0; }
		th, td { border: 1px solid #e5e7eb; padding: 12px; text-align: left; }
		th { background: #2563eb; color: white; }
		tr:nth-child(even) { background: #f9fafb; }
		.active { background: #d1fae5; font-weight: bold; }
		.back { margin-bottom: 20px; }
		.back a { color: #2563eb; text-decoration: none; }
	</style>
</head>
<body>
	<div class="back">
		<a href="/">&larr; Kembali ke Beranda</a>
	</div>
	<h1>Jadwal Pelaksanaan SPMB</h1>
	<p>Tahun Ajaran 2025/2026</p>

	<h2>Jadwal Pendaftaran</h2>
	<table>
		<tr>
			<th>Kegiatan</th>
			<th>Tanggal</th>
			<th>Keterangan</th>
		</tr>
		<tr class="active">
			<td>Pendaftaran Online</td>
			<td>1 Januari - 31 Desember 2025</td>
			<td>Selama tahun ajaran berlangsung</td>
		</tr>
		<tr>
			<td>Verifikasi Berkas</td>
			<td>Setiap hari kerja</td>
			<td>Di sekolah tujuan</td>
		</tr>
		<tr>
			<td>Seleksi</td>
			<td>1 - 15 Januari 2026</td>
			<td>Oleh panitia sekolah</td>
		</tr>
		<tr>
			<td>Pengumuman</td>
			<td>1 Juli 2025</td>
			<td>Online dan di sekolah</td>
		</tr>
		<tr>
			<td>Daftar Ulang</td>
			<td>5 - 10 Juli 2025</td>
			<td>Di sekolah yang diterima</td>
		</tr>
	</table>

	<h2>Jalur Pendaftaran</h2>
	<table>
		<tr>
			<th>Jalur</th>
			<th>Periode</th>
			<th>Kuota</th>
		</tr>
		<tr>
			<td>Zonasi</td>
			<td>1 Januari - 30 Juni 2025</td>
			<td>50%</td>
		</tr>
		<tr>
			<td>Afirmasi</td>
			<td>1 Januari - 30 Juni 2025</td>
			<td>15%</td>
		</tr>
		<tr>
			<td>Mutasi</td>
			<td>1 Januari - 30 Juni 2025</td>
			<td>5%</td>
		</tr>
		<tr>
			<td>Prestasi</td>
			<td>1 Januari - 30 Juni 2025</td>
			<td>30%</td>
		</tr>
	</table>

	<h2>Waktu Layanan</h2>
	<table>
		<tr>
			<th>Hari</th>
			<th>Waktu</th>
		</tr>
		<tr>
			<td>Senin - Kamis</td>
			<td>08.00 - 15.00 WIB</td>
		</tr>
		<tr>
			<td>Jumat</td>
			<td>08.00 - 11.30 WIB</td>
		</tr>
		<tr>
			<td>Sabtu</td>
			<td>08.00 - 12.00 WIB</td>
		</tr>
		<tr>
			<td>Minggu</td>
			<td>Tutup</td>
		</tr>
	</table>

	<div style="background: #fef3c7; padding: 15px; border-radius: 5px; margin: 20px 0;">
		<strong>Catatan:</strong>
		<ul>
			<li>Jadwal dapat berubah sewaktu-waktu</li>
			<li>Informasi lebih lanjut hubungi sekolah tujuan</li>
			<li>Pantau website resmi Dinas Pendidikan Kota Batam</li>
		</ul>
	</div>
</body>
</html>`

	t, _ := template.New("jadwal").Parse(tmpl)
	c.Header("Content-Type", "text/html")
	t.Execute(c.Writer, nil)
}

// Pendataan menampilkan halaman data pendataan (public data listing)
// GET /pendataan
func (h *HmHandler) Pendataan(c *gin.Context) {
	// Get jenjang dari query
	jenjang := c.DefaultQuery("jenjang", "SD")
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	search := c.Query("search")

	// Get data from repository (public, no auth needed)
	pesertas, total, err := h.pesertaRepo.FindPublicData(c.Request.Context(), jenjang, page, limit, search)
	if err != nil {
		c.HTML(http.StatusInternalServerError, "error", gin.H{
			"message": "Gagal mengambil data",
		})
		return
	}

	// Calculate total pages
	totalPages := (total + limit - 1) / limit

	// Render HTML table
	tmpl := `<!DOCTYPE html>
<html lang="id">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Data Pendataan - SPMB Kota Batam</title>
	<style>
		body { font-family: Arial, sans-serif; line-height: 1.6; max-width: 1400px; margin: 0 auto; padding: 20px; }
		h1 { color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 10px; }
		.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 20px 0; }
		.stat-card { background: #f9fafb; padding: 20px; border-radius: 8px; text-align: center; border-left: 4px solid #2563eb; }
		.stat-card h3 { color: #2563eb; margin: 0; font-size: 32px; }
		.stat-card p { color: #6b7280; margin: 5px 0 0 0; }
		table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px; }
		th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; }
		th { background: #2563eb; color: white; position: sticky; top: 0; }
		tr:nth-child(even) { background: #f9fafb; }
		tr:hover { background: #e0f2fe; }
		.search-form { margin: 20px 0; padding: 20px; background: #f9fafb; border-radius: 8px; }
		.search-form input { padding: 10px; width: 300px; border: 1px solid #d1d5db; border-radius: 5px; }
		.search-form button { padding: 10px 20px; background: #2563eb; color: white; border: none; border-radius: 5px; cursor: pointer; }
		.pagination { margin: 20px 0; text-align: center; }
		.pagination a { padding: 10px 15px; margin: 0 5px; border: 1px solid #d1d5db; text-decoration: none; border-radius: 5px; }
		.pagination a:hover { background: #2563eb; color: white; }
		.pagination .active { background: #2563eb; color: white; }
		.back { margin-bottom: 20px; }
		.back a { color: #2563eb; text-decoration: none; }
		.lengkap { color: #10b981; font-weight: bold; }
		.belum { color: #ef4444; font-weight: bold; }
	</style>
</head>
<body>
	<div class="back">
		<a href="/">&larr; Kembali ke Beranda</a>
	</div>
	<h1>Data Pendataan SPMB</h1>
	<p>Jenjang: {{ .Jenjang }} | Total Pendaftar: {{ .Total }}</p>

	<div class="stats">
		<div class="stat-card">
			<h3>{{ .Total }}</h3>
			<p>Total Pendaftar</p>
		</div>
		<div class="stat-card">
			<h3>{{ .Lengkap }}</h3>
			<p>Data Lengkap</p>
		</div>
		<div class="stat-card">
			<h3>{{ .Belum }}</h3>
			<p>Belum Lengkap</p>
		</div>
	</div>

	<div class="search-form">
		<form method="GET" action="/pendataan">
			<input type="hidden" name="jenjang" value="{{ .Jenjang }}">
			<input type="text" name="search" placeholder="Cari berdasarkan nama atau no pendaftaran..." value="{{ .Search }}">
			<button type="submit">Cari</button>
		</form>
	</div>

	<table>
		<thead>
			<tr>
				<th>No</th>
				<th>No Pendaftaran</th>
				<th>Nama Lengkap</th>
				<th>NIK</th>
				<th>Jenis Kelamin</th>
				<th>Data Diri</th>
				<th>Perwalian</th>
				<th>Berkas</th>
				<th>Status</th>
			</tr>
		</thead>
		<tbody>
			{{ range $idx, $item := .Data }}
			<tr>
				<td>{{ add $idx $.Offset }}</td>
				<td>{{ $item.NoPendaftaran }}</td>
				<td>{{ $item.NamaLengkap }}</td>
				<td>{{ formatNIK $item.NIK }}</td>
				<td>{{ formatJK $item.JenisKelamin }}</td>
				<td class="{{ if $item.CompleteDataDiri }}lengkap{{ else }}belum{{ end }}">
					{{ if $item.CompleteDataDiri }}✓{{ else }}✗{{ end }}
				</td>
				<td class="{{ if $item.CompletePerwalian }}lengkap{{ else }}belum{{ end }}">
					{{ if $item.CompletePerwalian }}✓{{ else }}✗{{ end }}
				</td>
				<td class="{{ if $item.CompleteBerkas }}lengkap{{ else }}belum{{ end }}">
					{{ if $item.CompleteBerkas }}✓{{ else }}✗{{ end }}
				</td>
				<td>{{ $item.Status }}</td>
			</tr>
			{{ end }}
		</tbody>
	</table>

	<div class="pagination">
		{{ if gt .Page 1 }}
		<a href="/pendataan?jenjang={{ .Jenjang }}&page={{ sub .Page 1 }}&search={{ .Search }}"> &laquo; Prev</a>
		{{ end }}

		<span class="active">{{ .Page }}</span>

		{{ if lt .Page .TotalPages }}
		<a href="/pendataan?jenjang={{ .Jenjang }}&page={{ add .Page 1 }}&search={{ .Search }}">Next &raquo;</a>
		{{ end }}
	</div>
</body>
</html>`

	// Helper functions for template
	funcMap := template.FuncMap(map[string]interface{}{
		"add": func(a, b int) int {
			return a + b
		},
		"sub": func(a, b int) int {
			return a - b
		},
		"formatNIK": func(nik string) string {
			if len(nik) == 16 {
				return nik[0:6] + " **** **** " + nik[12:16]
			}
			return nik
		},
		"formatJK": func(jk string) string {
			if jk == "L" {
				return "Laki-laki"
			}
			return "Perempuan"
		},
	})

	// Count lengkap & belum
	lengkap := 0
	belum := 0
	for _, p := range pesertas {
		if p.CompleteDataDiri == 1 && p.CompletePerwalian == 1 && p.CompleteBerkas == 1 {
			lengkap++
		} else {
			belum++
		}
	}

	t, _ := template.New("pendataan").Funcs(funcMap).Parse(tmpl)
	data := map[string]interface{}{
		"Jenjang":    jenjang,
		"Page":       page,
		"Limit":      limit,
		"Total":      total,
		"TotalPages": totalPages,
		"Lengkap":    lengkap,
		"Belum":      belum,
		"Data":       pesertas,
		"Search":     search,
		"Offset":     (page-1)*limit + 1,
	}

	t.Execute(c.Writer, data)
}

// SekolahList menampilkan halaman daftar sekolah
// GET /sekolah
func (h *HmHandler) SekolahList(c *gin.Context) {
	jenjang := c.DefaultQuery("jenjang", "SD")

	// Get sekolah data
	sekolahs, err := h.sekolahRepo.FindAll(c.Request.Context(), jenjang, "")
	if err != nil {
		c.HTML(http.StatusInternalServerError, "error", gin.H{
			"message": "Gagal mengambil data sekolah",
		})
		return
	}

	tmpl := `<!DOCTYPE html>
<html lang="id">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Daftar Sekolah - SPMB Kota Batam</title>
	<style>
		body { font-family: Arial, sans-serif; line-height: 1.6; max-width: 1200px; margin: 0 auto; padding: 20px; }
		h1 { color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 10px; }
		.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; margin: 20px 0; }
		.card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; cursor: pointer; transition: transform 0.2s; }
		.card:hover { transform: translateY(-5px); box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
		.card h3 { color: #2563eb; margin: 0 0 10px 0; }
		.card p { color: #6b7280; margin: 5px 0; }
		.card .quota { background: #d1fae5; padding: 5px 10px; border-radius: 5px; display: inline-block; margin-top: 10px; }
		.back { margin-bottom: 20px; }
		.back a { color: #2563eb; text-decoration: none; }
	</style>
</head>
<body>
	<div class="back">
		<a href="/">&larr; Kembali ke Beranda</a>
	</div>
	<h1>Daftar Sekolah</h1>
	<p>Jenjang: {{ .Jenjang }} | Total: {{ .Total }} Sekolah</p>

	<div class="grid">
		{{ range .Data }}
		<div class="card">
			<h3>{{ .NamaSekolah }}</h3>
			<p><strong>NPSN:</strong> {{ .NPSN }}</p>
			<p><strong>Alamat:</strong> {{ .Alamat }}</p>
			<p><strong>Kecamatan:</strong> {{ .Kecamatan }}</p>
			<p><strong>Telepon:</strong> {{ .Telepon }}</p>
			<span class="quota">Kuota: {{ .Kuota }}</span>
		</div>
		{{ end }}
	</div>
</body>
</html>`

	t, _ := template.New("sekolah").Parse(tmpl)
	data := map[string]interface{}{
		"Jenjang": jenjang,
		"Total":   len(sekolahs),
		"Data":    sekolahs,
	}

	c.Header("Content-Type", "text/html")
	t.Execute(c.Writer, data)
}

// PengumumanPage menampilkan halaman pengumuman
// GET /pengumuman
func (h *HmHandler) PengumumanPage(c *gin.Context) {
	jenjang := c.DefaultQuery("jenjang", "SD")

	// Check if announcement period
	now := time.Now()
	announcementDate, _ := time.Parse("2006-01-02", "2025-07-01")
	isAnnounced := now.After(announcementDate) || now.Equal(announcementDate)

	tmpl := `<!DOCTYPE html>
<html lang="id">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Pengumuman - SPMB Kota Batam</title>
	<style>
		body { font-family: Arial, sans-serif; line-height: 1.8; max-width: 900px; margin: 0 auto; padding: 20px; text-align: center; }
		h1 { color: #2563eb; margin-bottom: 30px; }
		.notice { background: #fef3c7; padding: 30px; border-radius: 8px; margin: 20px 0; }
		.notice h2 { color: #92400e; margin: 0 0 15px 0; }
		.announced { background: #d1fae5; padding: 30px; border-radius: 8px; margin: 20px 0; }
		.announced h2 { color: #065f46; margin: 0 0 15px 0; }
		.form { background: #f9fafb; padding: 20px; border-radius: 8px; margin: 30px 0; }
		.form input { padding: 12px; width: 300px; border: 1px solid #d1d5db; border-radius: 5px; margin: 10px; }
		.form button { padding: 12px 30px; background: #2563eb; color: white; border: none; border-radius: 5px; cursor: pointer; margin: 10px; }
		.back { text-align: left; margin-bottom: 20px; }
		.back a { color: #2563eb; text-decoration: none; }
	</style>
</head>
<body>
	<div class="back">
		<a href="/">&larr; Kembali ke Beranda</a>
	</div>
	<h1>Pengumuman Kelulusan</h1>
	<p>SPMB Kota Batam Tahun Ajaran 2025/2026</p>

	{{ if .IsAnnounced }}
	<div class="announced">
		<h2>✅ Pengumuman Sudah Diterbitkan</h2>
		<p>Silakan cek hasil seleksi dengan memasukkan Nomor Pendaftaran</p>
	</div>

	<div class="form">
		<h3>Cek Pengumuman</h3>
		<form method="GET" action="/api/v1/peserta/status">
			<input type="text" name="no_pendaftaran" placeholder="Masukkan Nomor Pendaftaran" required>
			<input type="hidden" name="jenjang" value="{{ .Jenjang }}">
			<button type="submit">Cek Status</button>
		</form>
	</div>
	{{ else }}
	<div class="notice">
		<h2>⏳ Pengumuman Belum Diterbitkan</h2>
		<p>Pengumuman akan diterbitkan pada:</p>
		<p style="font-size: 24px; font-weight: bold; color: #2563eb; margin: 20px 0;">
			1 Juli 2025
		</p>
		<p>Silakan cek kembali pada tanggal tersebut</p>
	</div>
	{{ end }}

	<div style="margin-top: 50px; padding: 20px; background: #f3f4f6; border-radius: 8px;">
		<h3>Informasi</h3>
		<ul style="list-style: none; padding: 0;">
			<li>📅 Tanggal Pengumuman: 1 Juli 2025</li>
			<li>📝 Daftar Ulang: 5 - 10 Juli 2025</li>
			<li>🏫 Lokasi: Sekolah tujuan masing-masing</li>
			<li>📞 Hubungi: Dinas Pendidikan Kota Batam</li>
		</ul>
	</div>
</body>
</html>`

	t, _ := template.New("pengumuman").Parse(tmpl)
	data := map[string]interface{}{
		"Jenjang":     jenjang,
		"IsAnnounced": isAnnounced,
	}

	c.Header("Content-Type", "text/html")
	t.Execute(c.Writer, data)
}

// PrivacyPolicy menampilkan halaman kebijakan privasi
// GET /privacy
func (h *HmHandler) PrivacyPolicy(c *gin.Context) {
	tmpl := `<!DOCTYPE html>
<html lang="id">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Kebijakan Privasi - SPMB Kota Batam</title>
	<style>
		body { font-family: Arial, sans-serif; line-height: 1.8; max-width: 900px; margin: 0 auto; padding: 20px; }
		h1 { color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 10px; }
		h2 { color: #1e40af; margin-top: 30px; }
		p { margin: 10px 0; }
		ul { margin: 10px 0 10px 30px; }
		.back { margin-bottom: 20px; }
		.back a { color: #2563eb; text-decoration: none; }
	</style>
</head>
<body>
	<div class="back">
		<a href="/">&larr; Kembali ke Beranda</a>
	</div>
	<h1>Kebijakan Privasi</h1>
	<p>Tanggal Efektif: 1 Januari 2025</p>

	<h2>1. Pengumpulan Data</h2>
	<p>Kami mengumpulkan data pribadi peserta didik untuk keperluan pendaftaran sekolah, meliputi:</p>
	<ul>
		<li>Nama lengkap</li>
		<li>Nomor Induk Kependudukan (NIK)</li>
		<li>Tempat dan tanggal lahir</li>
		<li>Alamat domisili</li>
		<li>Data orang tua/wali</li>
		<li>Dokumen pendukung (KK, Akta, dll)</li>
	</ul>

	<h2>2. Penggunaan Data</h2>
	<p>Data yang dikumpulkan digunakan untuk:</p>
	<ul>
		<li>Proses pendaftaran peserta didik baru</li>
		<li>Verifikasi kelengkapan berkas</li>
		<li>Seleksi dan penempatan sekolah</li>
		<li>Komunikasi terkait pendaftaran</li>
		<li>Laporan statistik pendidikan</li>
	</ul>

	<h2>3. Perlindungan Data</h2>
	<p>Kami berkomitmen melindungi data pribadi Anda dengan:</p>
	<ul>
		<li>Enkripsi data yang tersimpan</li>
		<li>Akses terbatas untuk petugas berwenang</li>
		<li>Tidak menjual data ke pihak ketiga</li>
		<li>Mematuhi UU Perlindungan Data Pribadi</li>
	</ul>

	<h2>4. Hak Peserta Didik</h2>
	<p>Anda memiliki hak untuk:</p>
	<ul>
		<li>Mengakses data pribadi yang disimpan</li>
		<li>Memperbarui data yang tidak akurat</li>
		<li>Menghapus data (sesuai ketentuan)</li>
		</ul>
	</ul>

	<h2>5. Retensi Data</h2>
	<p>Data pendaftaran akan disimpan selama 5 tahun setelah tahun ajaran berakhir untuk keperluan arsip dan audit.</p>

	<h2>6. Kontak</h2>
	<p>Untuk pertanyaan seputar privasi data, hubungi:</p>
	<p><strong>Dinas Pendidikan Kota Batam</strong><br>
	Email: privasi@disdik.batam.go.id<br>
	Telepon: (0778) XXX XXX</p>

	<p style="margin-top: 50px; color: #6b7280; font-size: 12px;">
		Kebijakan ini dapat diperbarui sewaktu-waktu tanpa pemberitahuan sebelumnya.
	</p>
</body>
</html>`

	t, _ := template.New("privacy").Parse(tmpl)
	c.Header("Content-Type", "text/html")
	t.Execute(c.Writer, nil)
}

// ServeStatic menampilkan file statis
func (h *HmHandler) ServeStatic(c *gin.Context) {
	filepath := c.Param("filepath")
	// Serve static files from public directory
	c.File("public/" + filepath)
}
