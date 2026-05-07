"use client";

import { useState, useEffect, useRef } from "react";
import { X, Play, Pause, Volume2, VolumeX, Maximize2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useSystemSettings } from "@/contexts/SystemSettingsContext";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function GreetingVideoModal() {
    const { settings, loading } = useSystemSettings();
    const [isOpen, setIsOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [volume, setVolume] = useState(0.6); // 60%
    const [muted, setMuted] = useState(true); // Must start muted for autoplay
    const [played, setPlayed] = useState(0);
    const [duration, setDuration] = useState(0);
    const [showingControls, setShowingControls] = useState(true);
    const [buffering, setBuffering] = useState(false);
    const [error, setError] = useState(false);
    const [isYouTube, setIsYouTube] = useState(false);
    const [ytId, setYtId] = useState("");
    const [interactionRequired, setInteractionRequired] = useState(true);

    const videoRef = useRef<HTMLVideoElement>(null);
    const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (mounted && !loading && settings?.greeting_video_url) {
            const url = settings.greeting_video_url;
            const isYT = url.includes("youtube.com") || url.includes("youtu.be");
            setIsYouTube(isYT);

            if (isYT) {
                const id = url.includes("youtu.be/")
                    ? url.split("youtu.be/")[1]?.split(/[?#]/)[0]
                    : url.split("v=")[1]?.split(/[&?#]/)[0];
                setYtId(id);
            }

            const hasShown = sessionStorage.getItem("greeting_shown");
            if (!hasShown) {
                const timer = setTimeout(() => {
                    setIsOpen(true);
                    sessionStorage.setItem("greeting_shown", "true");
                }, 1000);
                return () => clearTimeout(timer);
            }
        }
    }, [settings, loading, mounted]);

    // Handle initial volume and autoplay for native video
    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (isOpen) {
            setPlaying(true);
            setMuted(true);

            if (videoRef.current) {
                videoRef.current.muted = true;
                videoRef.current.volume = 0.6;
                videoRef.current.play().catch(e => {
                    console.log("Autoplay blocked, waiting for interaction:", e);
                });

                // Automatic unmuting after 3 seconds as requested
                timer = setTimeout(() => {
                    if (videoRef.current) {
                        videoRef.current.muted = false;
                        setMuted(false);
                        console.log("Auto-unmuting after delay...");
                    }
                }, 3000);
            }
        }
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [isOpen]);

    // Handle global click to unmute if possible
    useEffect(() => {
        const handleGlobalClick = () => {
            if (isOpen && muted && videoRef.current) {
                handleToggleMute();
                setInteractionRequired(false);
                setShowingControls(false);
            }
        };

        if (isOpen && muted) {
            window.addEventListener('click', handleGlobalClick);
            return () => window.removeEventListener('click', handleGlobalClick);
        }
    }, [isOpen, muted]);

    // Handle auto-pause on scroll, page hide, or navigation
    useEffect(() => {
        if (!isOpen || !playing) return;

        const handleScroll = () => {
            if (window.scrollY > 300) {
                console.log("Auto-pausing due to scroll...");
                handlePlayPause();
            }
        };

        const handleVisibilityChange = () => {
            if (document.hidden) {
                console.log("Auto-pausing due to page hide...");
                if (playing) handlePlayPause();
            }
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            window.removeEventListener('scroll', handleScroll);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [isOpen, playing]);

    const handlePlayPause = (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (isYouTube) {
            setPlaying(!playing);
            return;
        }

        if (videoRef.current) {
            if (playing) {
                videoRef.current.pause();
                setShowingControls(true);
            } else {
                videoRef.current.play().catch(e => console.error("Playback failed:", e));
                setShowingControls(false);
            }
            setPlaying(!playing);
        }
    };

    const handleToggleMute = () => {
        if (videoRef.current) {
            videoRef.current.muted = !muted;
            setMuted(!muted);
        }
    };

    const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = parseFloat(e.target.value);
        setPlayed(val);
        if (videoRef.current) {
            videoRef.current.currentTime = val * duration;
        }
    };

    const formatTime = (seconds: number) => {
        const date = new Date(seconds * 1000);
        const mm = date.getUTCMinutes();
        const ss = date.getUTCSeconds().toString().padStart(2, '0');
        return `${mm}:${ss}`;
    };

    if (!settings?.greeting_video_url) return null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (!open && videoRef.current) {
                videoRef.current.pause();
                setPlaying(false);
            }
        }}>
            <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black border-none ring-0 focus:ring-0 shadow-[0_0_50px_rgba(0,0,0,0.8)] sm:rounded-2xl">
                <div className="sr-only">
                    <DialogTitle>Video Sambutan</DialogTitle>
                    <DialogDescription>Video sambutan dari panitia SPMB</DialogDescription>
                </div>

                <div
                    className="relative aspect-video w-full group overflow-hidden bg-slate-950 sm:rounded-2xl"
                >
                    {isYouTube ? (
                        <iframe
                            className="w-full h-full"
                            src={`https://www.youtube.com/embed/${ytId}?autoplay=1&mute=1&rel=0&modestbranding=1&enablejsapi=1`}
                            allow="autoplay; encrypted-media"
                            allowFullScreen
                        />
                    ) : (
                        <video
                            ref={videoRef}
                            src={settings.greeting_video_url}
                            className="w-full h-full object-contain cursor-pointer"
                            playsInline
                            autoPlay
                            muted
                            onClick={(e) => {
                                e.stopPropagation();
                                if (muted) {
                                    handleToggleMute();
                                    setInteractionRequired(false);
                                    setShowingControls(false);
                                } else {
                                    setShowingControls(!showingControls);
                                }
                            }}
                            onPlay={() => {
                                setPlaying(true);
                                setInteractionRequired(muted);
                                if (!muted) setShowingControls(false);
                            }}
                            onPause={() => setPlaying(false)}
                            onTimeUpdate={() => {
                                if (videoRef.current && videoRef.current.duration) {
                                    setPlayed(videoRef.current.currentTime / videoRef.current.duration);
                                }
                            }}
                            onLoadedMetadata={() => {
                                if (videoRef.current) {
                                    const dur = videoRef.current.duration;
                                    setDuration(dur || 0);
                                    videoRef.current.volume = 0.6;
                                }
                            }}
                            onWaiting={() => setBuffering(true)}
                            onPlaying={() => setBuffering(false)}
                            onError={() => setError(true)}
                        />
                    )}


                    {/* Custom Controls (Only for native video) */}
                    {!isYouTube && (
                        <AnimatePresence>
                            {(showingControls || !playing) && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="absolute inset-0 z-30 flex flex-col justify-between p-4 bg-gradient-to-t from-black/80 via-transparent to-black/40"
                                >
                                    <div className="flex justify-between items-start">
                                        <div className="flex items-center gap-2">
                                            <div className="w-1.5 h-6 bg-primary rounded-full" />
                                            <h3 className="text-white font-semibold drop-shadow-md">Video Sambutan</h3>
                                        </div>
                                        <button
                                            onClick={() => setIsOpen(false)}
                                            className="p-1.5 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                                        >
                                            <X className="h-5 w-5" />
                                        </button>
                                    </div>


                                    <div className="space-y-4">
                                        <input
                                            type="range"
                                            min={0}
                                            max={0.999999}
                                            step="any"
                                            value={played || 0}
                                            onChange={handleSeekChange}
                                            className="w-full h-1.5 accent-primary bg-white/20 rounded-lg appearance-none cursor-pointer"
                                        />
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <button onClick={handlePlayPause} className="text-white">
                                                    {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
                                                </button>
                                                <button onClick={handleToggleMute} className="text-white">
                                                    {muted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
                                                </button>
                                                <div className="text-white text-xs font-mono">
                                                    {formatTime(played * duration)} / {formatTime(duration)}
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => videoRef.current?.requestFullscreen()}
                                                className="text-white"
                                            >
                                                <Maximize2 className="h-5 w-5" />
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    )}

                    {/* Simple Header for YouTube */}
                    {isYouTube && (
                        <div className="absolute top-4 right-4 z-50">
                            <button
                                onClick={() => setIsOpen(false)}
                                className="p-1.5 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors backdrop-blur-md"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
