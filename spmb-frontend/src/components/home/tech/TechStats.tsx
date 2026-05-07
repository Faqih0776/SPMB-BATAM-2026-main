"use client"

const stats = [
  {
    icon: <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
    value: "30.200+",
    label: "Total Pendaftar",
    description: "Calon peserta didik terdaftar",
  },
  {
    icon: <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>,
    value: "98.7%",
    label: "Tingkat Kelulusan",
    description: "Peserta diterima di sekolah pilihan",
  },
  {
    icon: <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>,
    value: "142",
    label: "Sekolah Negeri",
    description: "SD & SMP tersebar di Kota Batam",
  },
  {
    icon: <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>,
    value: "< 24 Jam",
    label: "Waktu Verifikasi",
    description: "Rata-rata proses verifikasi berkas",
  },
]


export function TechStats() {
  return (
    <section id="statistik" className="w-full py-24">
      <div className="max-w-7xl mx-auto px-6">
        {/* Stats Grid */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold mb-4">
            STATISTIK
          </div>
          <h3 className="text-3xl md:text-4xl font-bold mb-4">SPMB Batam dalam Angka</h3>
          <p className="text-muted-foreground text-lg">Data terkini sistem penerimaan murid baru Kota Batam</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-24">
          {stats.map((stat, index) => (
            <div key={index} className="glass p-6 rounded-xl text-center group hover:border-primary/30 transition-all">
              <div className="w-14 h-14 mx-auto mb-4 bg-primary/10 rounded-xl flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all">
                {stat.icon}
              </div>
              <span className="text-3xl font-bold text-primary block mb-1">{stat.value}</span>
              <h4 className="font-bold text-sm mb-1">{stat.label}</h4>
              <p className="text-xs text-muted-foreground">{stat.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
