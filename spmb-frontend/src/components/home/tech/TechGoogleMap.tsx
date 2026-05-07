"use client"

import { useEffect, useRef, useState } from "react"

export interface MapSchool {
    id: number
    name: string
    level: string
    lat?: number
    lng?: number
    address?: string
    npsn?: string
    noTelp?: string
    quotaZonasi?: number
    quotaAfirmasi?: number
    quotaPerpindahan?: number
    quotaPrestasi?: number
}

interface TechGoogleMapProps {
    schools: MapSchool[]
    selectedLevel?: string // Optional, kept for compatibility if passed
    initialQuery?: string | null
    userLocation?: { lat: number, lng: number } | null
}

export default function TechGoogleMap({ schools, initialQuery, userLocation }: TechGoogleMapProps) {
    const mapRef = useRef<HTMLDivElement>(null)
    const isMapInitialized = useRef(false)

    // Refs to hold map instances without triggering re-renders unnecessarily
    const googleMapRef = useRef<google.maps.Map | null>(null)
    const markersRef = useRef<google.maps.Marker[]>([])
    const infoWindowRef = useRef<google.maps.InfoWindow | null>(null)
    const zoomIntervalRef = useRef<NodeJS.Timeout | null>(null) // Ref for managing zoom animation interval

    // New refs for routing
    const directionsServiceRef = useRef<google.maps.DirectionsService | null>(null)
    const directionsRendererRef = useRef<google.maps.DirectionsRenderer | null>(null)
    const userMarkerRef = useRef<google.maps.Marker | null>(null)

    const [mapReady, setMapReady] = useState(false)
    const lastZoomedQuery = useRef<string | null>(null)

    // Track distance and route state for currently open info window
    const [routeInfo, setRouteInfo] = useState<{
        distance: string,
        duration: string,
        schoolId: number
    } | null>(null)



    // Initialize Map Script
    useEffect(() => {
        // If map already initialized, skip
        if (isMapInitialized.current) return

        const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
        if (!apiKey) {
            console.error("Google Maps API Key missing!")
            return
        }

        const initMapLogic = () => {
            if (!mapRef.current || !window.google || !window.google.maps) return

            isMapInitialized.current = true

            const mapOptions: google.maps.MapOptions = {
                center: { lat: 1.1316, lng: 104.0687 }, // Batam
                zoom: 12,
                mapTypeId: window.google.maps.MapTypeId.HYBRID, // Default to Satellite (Hybrid) view
                isFractionalZoomEnabled: true, // ENABLE SMOOTH ZOOM (Decimal zoom levels)
                disableDefaultUI: false,
                controlSize: 32,
                // Styles array is ignored in Satellite/Hybrid mode usually, but kept for fallback
                styles: [
                    {
                        featureType: "all",
                        elementType: "geometry",
                        stylers: [{ color: "#e5e7eb" }],
                    },
                    {
                        featureType: "water",
                        elementType: "geometry",
                        stylers: [{ color: "#a5b4fc" }],
                    },
                ]
            }

            const map = new window.google.maps.Map(mapRef.current, mapOptions)
            googleMapRef.current = map

            infoWindowRef.current = new window.google.maps.InfoWindow({
                maxWidth: 320,
            })

            directionsServiceRef.current = new window.google.maps.DirectionsService()
            directionsRendererRef.current = new window.google.maps.DirectionsRenderer({
                map: map,
                suppressMarkers: true, // We draw our own markers
                polylineOptions: {
                    strokeColor: "#10b981", // Emerald 500
                    strokeWeight: 5,
                    strokeOpacity: 0.8
                }
            })

            setMapReady(true)
        }

        // Check if script already loaded
        if (window.google && window.google.maps) {
            initMapLogic()
            return
        }

        // Load script via tag
        const scriptId = "google-maps-script"
        const existingScript = document.getElementById(scriptId)

        if (existingScript) {
            // Script exists but maybe not loaded yet, wait for it
            existingScript.addEventListener("load", initMapLogic)
            return
        }

        const script = document.createElement("script")
        script.id = scriptId
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}`
        script.async = true
        script.defer = true
        script.onload = initMapLogic
        document.head.appendChild(script)

    }, [])

    // Cleanup animation on unmount
    useEffect(() => {
        return () => {
            if (zoomIntervalRef.current) {
                clearInterval(zoomIntervalRef.current as unknown as number)
            }
        }
    }, [])

    // Render/Update user location marker
    useEffect(() => {
        if (!mapReady || !googleMapRef.current || !userLocation) return

        const { lat, lng } = userLocation
        const center = new window.google.maps.LatLng(lat, lng)

        if (!userMarkerRef.current) {
            // Create user marker
            userMarkerRef.current = new window.google.maps.Marker({
                position: center,
                map: googleMapRef.current,
                title: "Lokasi Anda",
                icon: {
                    path: window.google.maps.SymbolPath.CIRCLE,
                    scale: 8,
                    fillColor: "#3b82f6", // Blue 500
                    fillOpacity: 1,
                    strokeColor: "white",
                    strokeWeight: 2,
                },
                zIndex: 999
            })
        } else {
            userMarkerRef.current.setPosition(center)
        }

    }, [mapReady, userLocation])

    // Update markers when schools change or map becomes ready
    useEffect(() => {
        if (!mapReady || !googleMapRef.current) return

        // Clear existing markers
        markersRef.current.forEach(m => m.setMap(null))
        markersRef.current = []

        // Add new markers
        schools.forEach(school => {
            if (!school.lat || !school.lng) return

            const color = school.level === "SD" ? "#e11d48" : "#0ea5e9"

            // Custom SVG Pin
            const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="40" viewBox="0 0 28 40">
          <path d="M14 0C6.27 0 0 6.27 0 14c0 10.5 14 26 14 26s14-15.5 14-26C28 6.27 21.73 0 14 0z" fill="${color}" stroke="white" stroke-width="1"/>
          <circle cx="14" cy="14" r="6" fill="white"/>
        </svg>
      `.trim()

            const iconUrl = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg)

            const marker = new window.google.maps.Marker({
                position: { lat: school.lat, lng: school.lng },
                map: googleMapRef.current,
                title: school.name,
                icon: {
                    url: iconUrl,
                    scaledSize: new window.google.maps.Size(28, 40),
                    anchor: new window.google.maps.Point(14, 40)
                },
                animation: window.google.maps.Animation.DROP,
            })

            // Popup Content
            const detailUrl = `/cari?q=${encodeURIComponent(school.name)}`
            const hasQuota = school.quotaZonasi != null || school.quotaAfirmasi != null ||
                school.quotaPerpindahan != null || school.quotaPrestasi != null

            let quotaHtml = ''
            if (hasQuota) {
                quotaHtml = `
          <div style="margin: 8px 0; padding: 8px 0; border-top: 1px solid #e5e7eb;">
            <strong style="font-size: 11px; color: #6b7280; text-transform: uppercase;">Kuota</strong>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 12px; margin-top: 4px;">
              ${school.quotaZonasi != null ? `<span>Zonasi: ${school.quotaZonasi}</span>` : ""}
              ${school.quotaAfirmasi != null ? `<span>Afirmasi: ${school.quotaAfirmasi}</span>` : ""}
              ${school.quotaPerpindahan != null ? `<span>Pindah: ${school.quotaPerpindahan}</span>` : ""}
              ${school.quotaPrestasi != null ? `<span>Prestasi: ${school.quotaPrestasi}</span>` : ""}
            </div>
          </div>
        `
            }

            const getInfoWindowHtml = (routeError: boolean = false, isCalculating: boolean = false) => `
        <div style="padding: 4px; font-family: inherit; color: #1f2937;" id="info-window-content-${school.id}">
          <h3 style="font-weight: 700; font-size: 14px; margin-bottom: 4px; color: ${color};">${school.name}</h3>
          <div style="font-size: 12px; line-height: 1.5;">
            <p style="margin: 0;"><strong>Jenjang:</strong> ${school.level}</p>
            ${school.npsn ? `<p style="margin: 0;"><strong>NPSN:</strong> ${school.npsn}</p>` : ""}
            <p style="margin: 4px 0;">${school.address || ""}</p>
            ${quotaHtml}
            
            ${userLocation ? `
            <div style="margin: 8px 0; padding: 8px; background: #f3f4f6; border-radius: 6px;">
              <strong style="display: block; font-size: 11px; color: #6b7280; text-transform: uppercase; margin-bottom: 4px;">Informasi Rute</strong>
              <div style="font-size: 11px; color: #6b7280; margin-bottom: 4px;">Jarak hanya informasi tambahan, bukan aturan cakupan.</div>
              ${isCalculating
                        ? `<div style="display:flex; align-items:center; gap:4px;"><span style="display:block; width:12px; height:12px; border:2px solid #10b981; border-top-color:transparent; border-radius:50%; animation: spin 1s linear infinite;"></span> Menghitung...</div>`
                        : routeError
                            ? `<span style="color: #ef4444;">Gagal menghitung rute darat</span>`
                            : `<span id="route-distance-${school.id}">Menunggu rute...</span>`
                    }
            </div>
            ` : ""}

            <a href="${detailUrl}" style="display: inline-block; margin-top: 8px; padding: 6px 12px; background: ${color}; color: white; text-decoration: none; font-size: 12px; font-weight: 600; border-radius: 6px; width: 100%; text-align: center; box-sizing: border-box;">
              Lihat Pendaftaran
            </a>
          </div>
        </div>
      `

            marker.addListener("click", () => {
                if (infoWindowRef.current && googleMapRef.current) {
                    // Clear any running zoom animation
                    if (zoomIntervalRef.current) {
                        clearInterval(zoomIntervalRef.current as unknown as number);
                    }

                    // Close InfoWindow during animation
                    infoWindowRef.current.close();

                    const targetZoom = 19;
                    const startZoom = googleMapRef.current.getZoom() || 12;
                    const markerPos = marker.getPosition() as google.maps.LatLng;

                    function calculateRouteAndRender() {
                        if (!userLocation || !directionsServiceRef.current || !directionsRendererRef.current) return;

                        directionsServiceRef.current.route(
                            {
                                origin: new window.google.maps.LatLng(userLocation.lat, userLocation.lng),
                                destination: markerPos,
                                travelMode: window.google.maps.TravelMode.DRIVING,
                            },
                            (response, status) => {
                                if (status === window.google.maps.DirectionsStatus.OK && response) {
                                    directionsRendererRef.current?.setDirections(response);

                                    const route = response.routes[0];
                                    if (route && route.legs && route.legs[0]) {
                                        const dist = route.legs[0].distance?.text || "N/A";
                                        const dur = route.legs[0].duration?.text || "N/A";

                                        // Update info window content live (with DOM to avoid re-open)
                                        setTimeout(() => {
                                            const el = document.getElementById(`route-distance-${school.id}`);
                                            if (el) {
                                                el.innerHTML = `<strong>Jarak:</strong> ${dist} (${dur})`;
                                            } else {
                                                // Fallback
                                                setRouteInfo({ distance: dist, duration: dur, schoolId: school.id });
                                            }
                                        }, 100);
                                    }
                                } else {
                                    console.error("Directions request failed due to " + status);
                                    if (infoWindowRef.current) {
                                        infoWindowRef.current.setContent(getInfoWindowHtml(true, false));
                                    }
                                }
                            }
                        );
                    }

                    // Jika sudah dekat, langsung buka saja
                    if (Math.abs(targetZoom - startZoom) < 2) {
                        googleMapRef.current.panTo(markerPos);
                        googleMapRef.current.setZoom(targetZoom);
                        infoWindowRef.current.setContent(getInfoWindowHtml(false, true));
                        infoWindowRef.current.open({
                            anchor: marker,
                            map: googleMapRef.current,
                        });
                        calculateRouteAndRender();
                        return;
                    }

                    let currentZ = startZoom;
                    googleMapRef.current.panTo(markerPos);

                    zoomIntervalRef.current = setInterval(() => {
                        // Naikkan zoom secara bertahap (integer steps lebih stabil di Google Maps)
                        // Tapi kita pakai 0.5 step agar lumayan halus tapi cepat
                        if (currentZ < targetZoom) {
                            currentZ += 1; // Loncat 1 level per 100ms (cukup cepat tapi terlihat animasinya)

                            // Clamp to target
                            if (currentZ > targetZoom) currentZ = targetZoom;

                            googleMapRef.current?.setZoom(currentZ);
                            googleMapRef.current?.panTo(markerPos); // Keep tracking
                        } else {
                            // Selesai Zoom
                            if (zoomIntervalRef.current) clearInterval(zoomIntervalRef.current as unknown as number);

                            // Final Adjustment & Open InfoWindow
                            googleMapRef.current?.setZoom(targetZoom);
                            googleMapRef.current?.panTo(markerPos);

                            setTimeout(() => {
                                if (infoWindowRef.current && googleMapRef.current) {
                                    infoWindowRef.current.setContent(getInfoWindowHtml(false, true));
                                    infoWindowRef.current.open({
                                        anchor: marker,
                                        map: googleMapRef.current,
                                    });
                                    calculateRouteAndRender();
                                }
                            }, 150); // Delay dikit biar render map stabil dulu
                        }
                    }, 80); // 80ms per level -> 12 ke 19 (7 level) = 560ms (Sangat Cepat & Responsif)
                }
            })

            markersRef.current.push(marker)
        })

        // Auto-Zoom logic if URL has ?q=...
        if (initialQuery && markersRef.current.length > 0) {
            // Prevent re-zoom if we already zoomed for this query
            if (lastZoomedQuery.current === initialQuery) return

            const queryLower = initialQuery.toLowerCase()
            const targetMarker = markersRef.current.find(m => {
                const title = m.getTitle()?.toLowerCase() || ""
                return title.includes(queryLower)
            })

            if (targetMarker) {
                console.log("Auto-zooming to:", targetMarker.getTitle())
                lastZoomedQuery.current = initialQuery // Mark as zoomed

                // Trigger click to start animation
                setTimeout(() => {
                    // Make sure map is centered exactly first
                    if (googleMapRef.current) {
                        googleMapRef.current.setCenter(targetMarker.getPosition() as google.maps.LatLng);
                    }
                    window.google.maps.event.trigger(targetMarker, "click")
                }, 1200)
            }
        }

    }, [schools, mapReady, initialQuery]) // Re-run if schools data updates or map becomes ready

    return (
        <div
            ref={mapRef}
            className="w-full h-full min-h-[500px] rounded-xl"
        />
    )
}
