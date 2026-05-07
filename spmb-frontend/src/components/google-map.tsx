"use client";

import { useRef, useEffect } from "react";
import { importLibrary } from "@googlemaps/js-api-loader";
import { ensureGoogleMapsLoaderConfigured } from "@/lib/google-maps-loader";

interface GoogleMapProps {
  lat: number;
  lng: number;
  destLat?: number;
  destLng?: number;
  zoom?: number;
  className?: string;
  markerTitle?: string;
  destTitle?: string;
  mapTypeId?: string;
  draggable?: boolean;
  onDragEnd?: (lat: number, lng: number) => void;
  showPolyline?: boolean;
}

export function GoogleMap({
  lat,
  lng,
  destLat,
  destLng,
  zoom = 18,
  className = "",
  markerTitle = "Lokasi Pendaftar",
  destTitle = "Lokasi Sekolah",
  mapTypeId = "hybrid",
  draggable = false,
  onDragEnd,
  showPolyline = false,
}: GoogleMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ensureGoogleMapsLoaderConfigured();

    importLibrary("maps").then(async ({ Map, InfoWindow }: any) => {
      if (!mapRef.current) return;

      const center = destLat && destLng 
        ? { lat: (lat + destLat) / 2, lng: (lng + destLng) / 2 }
        : { lat, lng };

      const map = new Map(mapRef.current, {
        center: center,
        zoom: destLat && destLng ? 13 : zoom,
        mapTypeId: mapTypeId as any,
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
        ],
      });

      // Load Marker library
      importLibrary("marker").then(({ Marker, Animation }: any) => {
        // Participant Marker
        const marker = new Marker({
          position: { lat, lng },
          map: map,
          title: markerTitle,
          draggable: draggable,
          animation: Animation?.DROP,
          label: "P",
        });

        if (draggable && onDragEnd) {
          marker.addListener("dragend", () => {
            const position = marker.getPosition();
            if (position) {
              onDragEnd(position.lat(), position.lng());
            }
          });
          
          const infoWindow = new InfoWindow({
            content: `<div style="color:#333;font-weight:600;padding:4px;">Tarik pin untuk menyesuaikan lokasi rumah Anda</div>`,
          });
          infoWindow.open(map, marker);
        }

        // Destination Marker (School)
        if (destLat && destLng) {
          const destMarker = new Marker({
            position: { lat: destLat, lng: destLng },
            map: map,
            title: destTitle,
            label: "S",
          });

          // Draw Polyline
          if (showPolyline) {
            importLibrary("maps").then(() => {
              const polyline = new google.maps.Polyline({
                path: [
                  { lat, lng },
                  { lat: destLat, lng: destLng },
                ],
                geodesic: true,
                strokeColor: "#3b82f6",
                strokeOpacity: 1.0,
                strokeWeight: 4,
                map: map,
              });
            });
          }

          // Adjust bounds to show both markers
          const bounds = new google.maps.LatLngBounds();
          bounds.extend({ lat, lng });
          bounds.extend({ lat: destLat, lng: destLng });
          map.fitBounds(bounds);
        }
      });
    }).catch((e: any) => {
      console.error("Failed to load Google Maps API", e);
    });
  }, [lat, lng, destLat, destLng, zoom, markerTitle, destTitle, mapTypeId, draggable, onDragEnd, showPolyline]);

  return (
    <div
      ref={mapRef}
      className={`rounded-lg border bg-muted ${className}`}
      style={{ height: "100%", width: "100%", minHeight: "300px" }}
    />
  );
}
