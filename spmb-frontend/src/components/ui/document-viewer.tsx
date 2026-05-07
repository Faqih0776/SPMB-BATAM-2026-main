"use client";

import React, { useState, useEffect, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
    ZoomIn,
    ZoomOut,
    RotateCw,
    Download,
    Maximize,
    ChevronLeft,
    ChevronRight,
    FileText,
    Image as ImageIcon,
    Loader2,
    X
} from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';

// Set up the worker
if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
    // pdfjs-dist 4.x uses .mjs for the worker
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

interface DocumentViewerProps {
    url: string;
    type: 'PDF' | 'Image' | string;
    className?: string;
    onClose?: () => void;
}

export function DocumentViewer({ url, type, className, onClose }: DocumentViewerProps) {
    const [numPages, setNumPages] = useState<number | null>(null);
    const [pageNumber, setPageNumber] = useState(1);
    const [scale, setScale] = useState(1.5);
    const [rotation, setRotation] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [pdf, setPdf] = useState<any>(null);
    const renderTaskRef = useRef<any>(null);

    const isPDF = type.toLowerCase() === 'pdf' || url.toLowerCase().endsWith('.pdf');

    useEffect(() => {
        if (isPDF && url && url !== '#') {
            loadPDF();
        } else if (!isPDF) {
            setLoading(false);
        }
    }, [url]);

    useEffect(() => {
        if (pdf && isPDF) {
            renderPage(pageNumber);
        }
    }, [pdf, pageNumber, scale, rotation]);

    useEffect(() => {
        return () => {
            if (renderTaskRef.current) {
                renderTaskRef.current.cancel();
            }
        };
    }, []);

    const loadPDF = async () => {
        setLoading(true);
        setError(null);
        try {
            const loadingTask = pdfjsLib.getDocument(url);
            const pdfDoc = await loadingTask.promise;
            setPdf(pdfDoc);
            setNumPages(pdfDoc.numPages);
            setLoading(false);
        } catch (err: any) {
            console.error('Error loading PDF:', err);
            setError('Gagal memuat dokumen PDF. Pastikan file dapat diakses.');
            setLoading(false);
        }
    };

    const renderPage = async (pageNum: number) => {
        if (!pdf || !canvasRef.current) return;

        try {
            // Cancel previous render task if still running
            if (renderTaskRef.current) {
                renderTaskRef.current.cancel();
            }

            const page = await pdf.getPage(pageNum);
            const viewport = page.getViewport({ scale, rotation });
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d');

            if (!context) return;

            canvas.height = viewport.height;
            canvas.width = viewport.width;

            const renderContext = {
                canvasContext: context,
                viewport: viewport,
            };

            const renderTask = page.render(renderContext);
            renderTaskRef.current = renderTask;
            await renderTask.promise;
        } catch (err: any) {
            // Ignore cancelled render errors
            if (err?.name !== 'RenderingCancelledException') {
                console.error('Error rendering page:', err);
            }
        }
    };

    const handleZoomIn = () => setScale(prev => Math.min(prev + 0.2, 3));
    const handleZoomOut = () => setScale(prev => Math.max(prev - 0.2, 0.5));
    const handleRotate = () => setRotation(prev => (prev + 90) % 360);

    const handleDownload = () => {
        const link = document.createElement('a');
        link.href = url;
        link.download = `dokumen-${Date.now()}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className={cn("flex flex-col h-full bg-slate-900 rounded-xl overflow-hidden shadow-2xl border border-slate-700", className)}>
            {/* Toolbar */}
            <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700 text-white z-10">
                <div className="flex items-center gap-3">
                    {isPDF ? <FileText className="h-4 w-4 text-primary" /> : <ImageIcon className="h-4 w-4 text-primary" />}
                    <span className="text-sm font-medium truncate max-w-[150px] md:max-w-xs">{url.split('/').pop() || 'Preview Dokumen'}</span>
                </div>

                <div className="flex items-center gap-1 md:gap-2">
                    {isPDF && numPages && numPages > 1 && (
                        <div className="flex items-center gap-2 mr-4 border-r border-slate-700 pr-4">
                            <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-400 hover:text-white"
                                onClick={() => setPageNumber(prev => Math.max(prev - 1, 1))}
                                disabled={pageNumber <= 1}
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <span className="text-xs font-mono">
                                {pageNumber} / {numPages}
                            </span>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-400 hover:text-white"
                                onClick={() => setPageNumber(prev => Math.min(prev + 1, numPages))}
                                disabled={pageNumber >= numPages}
                            >
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>
                    )}

                    <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-400 hover:text-white" onClick={handleZoomOut}>
                            <ZoomOut className="h-4 w-4" />
                        </Button>
                        <span className="text-xs font-mono w-10 text-center">{Math.round(scale * 100)}%</span>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-400 hover:text-white" onClick={handleZoomIn}>
                            <ZoomIn className="h-4 w-4" />
                        </Button>
                    </div>

                    <div className="h-4 w-[1px] bg-slate-700 mx-1 md:mx-2" />

                    <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-400 hover:text-white" onClick={handleRotate}>
                        <RotateCw className="h-4 w-4" />
                    </Button>

                    <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-400 hover:text-white" onClick={handleDownload}>
                        <Download className="h-4 w-4" />
                    </Button>

                    {onClose && (
                        <>
                            <div className="h-4 w-[1px] bg-slate-700 mx-1 md:mx-2" />
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-red-950/30" onClick={onClose}>
                                <X className="h-4 w-4" />
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {/* Main Content Area */}
            <div
                ref={containerRef}
                className="flex-1 overflow-auto bg-slate-950 flex justify-center p-4 md:p-8 touch-none relative"
                onWheel={(e) => {
                    if (e.ctrlKey) {
                        e.preventDefault();
                        if (e.deltaY < 0) handleZoomIn();
                        else handleZoomOut();
                    }
                }}
            >
                {loading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 gap-3 bg-slate-950 z-20">
                        <Loader2 className="h-10 w-10 animate-spin text-primary" />
                        <p className="text-sm font-medium">Sedang memuat dokumen...</p>
                    </div>
                )}

                {error && (
                    <div className="flex flex-col items-center justify-center text-slate-400 gap-4 max-w-md text-center p-6">
                        <div className="h-16 w-16 rounded-full bg-red-900/20 flex items-center justify-center">
                            <X className="h-8 w-8 text-red-500" />
                        </div>
                        <p className="text-sm font-medium">{error}</p>
                        <Button variant="outline" size="sm" onClick={() => isPDF ? loadPDF() : setLoading(false)}>
                            Coba Lagi
                        </Button>
                    </div>
                )}

                {!loading && !error && (
                    <div
                        className="shadow-2xl transition-transform duration-200 ease-out origin-center"
                        style={{
                            transform: !isPDF ? `rotate(${rotation}deg) scale(${scale})` : 'none',
                            marginTop: rotation % 180 !== 0 && !isPDF ? '40px' : '0'
                        }}
                    >
                        {isPDF ? (
                            <canvas ref={canvasRef} className="rounded-sm bg-white" />
                        ) : (
                            <img
                                src={url}
                                alt="Preview Dokumen"
                                className="max-w-none rounded-sm shadow-xl"
                                style={{ maxHeight: '80vh' }}
                            />
                        )}
                    </div>
                )}
            </div>

            {/* Footer / Info */}
            <div className="px-4 py-2 bg-slate-900 border-t border-slate-700 flex justify-between items-center text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                <span>SPMB Batam Digital Viewer</span>
                <div className="flex gap-4">
                    <span>{isPDF ? 'PDF Engine: Canvas' : 'Image Render: Native'}</span>
                    <span>Dihosting di MinIO Storage</span>
                </div>
            </div>
        </div>
    );
}
