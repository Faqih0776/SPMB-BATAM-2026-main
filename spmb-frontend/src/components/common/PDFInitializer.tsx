"use client";

import { useEffect } from "react";

export function PDFInitializer() {
  useEffect(() => {
    const initPDFWorker = async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        // @ts-expect-error - pdfjs-dist worker module doesn't have type definitions
        const pdfjsWorker = await import("pdfjs-dist/build/pdf.worker.min.mjs");
        pdfjsLib.GlobalWorkerOptions.workerSrc =
          (pdfjsWorker as { default?: string }).default ||
          "https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
      } catch (error) {
        console.warn("Failed to initialize PDF.js worker", error);
      }
    };

    initPDFWorker();
  }, []);

  return null;
}
