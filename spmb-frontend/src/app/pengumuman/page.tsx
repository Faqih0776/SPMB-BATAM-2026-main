"use client";

import Link from "next/link"
import { Bell, Calendar, ArrowRight, PlayCircle, Image as ImageIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { TechNavbar } from "@/components/home/tech/TechNavbar"
import { TechFooter } from "@/components/home/tech/TechFooter"
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";

export default function PengumumanPage() {
  const { settings, loading } = useSystemSettings();
  const announcements = settings?.informations?.filter(info => info.is_active) || [];
  const videos = settings?.videoTutorials?.filter(vid => vid.is_active) || [];

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20 transition-colors duration-300">
      
      {/* Background Decor */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-primary/10 rounded-full blur-[120px] opacity-50" />
        <div className="absolute bottom-[-5%] left-[-5%] w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-[120px] opacity-40" />
      </div>

      <TechNavbar />

      <main className="relative z-0 pb-20 pt-24 md:pt-32">
        <div className="max-w-7xl mx-auto px-6 text-center mb-16">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold mb-6 border border-primary/20"
            >
              <Bell className="h-4 w-4" />
              PUSAT INFORMASI
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 tracking-tight"
            >
              Pengumuman & <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-blue-500 to-primary/80 animate-gradient">Informasi Terbaru</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed"
            >
              Informasi terbaru dan video tutorial seputar pendaftaran peserta didik baru.
            </motion.p>
        </div>

        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-3 gap-10">
          
          <div className="lg:col-span-2 space-y-6">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><Bell className="text-primary"/> Informasi Terbaru</h2>
            {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="glass p-8 rounded-3xl border-transparent">
                    <Skeleton className="h-6 w-1/3 mb-4 rounded-xl" />
                    <Skeleton className="h-8 w-2/3 mb-4 rounded-xl" />
                    <Skeleton className="h-24 w-full rounded-xl" />
                  </div>
                ))
            ) : announcements.length > 0 ? (
                announcements.map((announcement, index) => (
                  <motion.article
                    key={announcement.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: index * 0.1 }}
                    className="glass group p-6 md:p-8 rounded-[2rem] border-primary/5 hover:border-primary/20 hover:shadow-xl hover:shadow-primary/5 transition-all overflow-hidden relative"
                  >
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-500" />
                    <div className="relative z-10 flex flex-col md:flex-row gap-6">
                      {announcement.image_url ? (
                        <div className="w-full md:w-1/3 aspect-video md:aspect-square rounded-2xl overflow-hidden shadow-sm flex-shrink-0">
                           <img src={announcement.image_url} alt={announcement.judul} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        </div>
                      ) : (
                        <div className="w-full md:w-1/3 aspect-video md:aspect-square rounded-2xl overflow-hidden border-2 border-dashed border-primary/10 flex items-center justify-center bg-primary/5 flex-shrink-0">
                           <ImageIcon className="text-primary/30 w-12 h-12" />
                        </div>
                      )}
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Calendar className="h-4 w-4" />
                              <span>{new Date(announcement.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                            </div>
                        </div>
                        <h3 className="text-2xl font-bold mb-4">{announcement.judul}</h3>
                        <div className="text-muted-foreground leading-relaxed line-clamp-4 text-sm" dangerouslySetInnerHTML={{ __html: announcement.konten }} />
                      </div>
                    </div>
                  </motion.article>
                ))
            ) : (
                 <div className="py-20 text-center glass rounded-[2rem] border-dashed border-primary/20">
                  <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground font-medium">Belum ada informasi terbaru.</p>
                </div>
            )}
          </div>

          <div className="space-y-6">
             <h2 className="text-2xl font-bold mb-6 flex items-center gap-2"><PlayCircle className="text-blue-500"/> Video Tutorial</h2>
             {loading ? (
                Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className="glass p-6 rounded-3xl border-transparent">
                    <Skeleton className="w-full aspect-video rounded-2xl mb-4" />
                    <Skeleton className="h-6 w-full mb-2 rounded-xl" />
                    <Skeleton className="h-4 w-2/3 rounded-xl" />
                  </div>
                ))
             ) : videos.length > 0 ? (
                 videos.map((vid, index) => (
                    <motion.div 
                        key={vid.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5, delay: index * 0.1 }}
                        className="glass group p-6 rounded-[2rem] border-primary/5 hover:border-primary/20 transition-all shadow-sm"
                    >
                         {/* Video Player */}
                         <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-lg mb-5 relative group">
                             <video 
                                src={vid.video_url} 
                                poster={vid.thumbnail}
                                controls 
                                className="w-full h-full object-cover"
                             />
                         </div>
                         <h3 className="text-lg font-bold mb-2">{vid.judul}</h3>
                         <p className="text-sm text-muted-foreground leading-relaxed">
                            {vid.deskripsi}
                         </p>
                    </motion.div>
                 ))
             ) : (
                <div className="py-20 text-center glass rounded-[2rem] border-dashed border-primary/20">
                  <PlayCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                  <p className="text-muted-foreground font-medium">Belum ada video tutorial.</p>
                </div>
             )}
          </div>

        </div>
      </main>

      <TechFooter />
    </div>
  )
}
