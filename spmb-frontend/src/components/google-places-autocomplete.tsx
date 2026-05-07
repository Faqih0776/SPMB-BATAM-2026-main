"use client";

import { useState, useEffect, useRef } from "react";
import { MapPin, X } from "lucide-react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { ensureGoogleMapsLoaderConfigured } from "@/lib/google-maps-loader";

interface GooglePlacesAutocompleteProps {
  onPlaceSelected: (place: {
    nama: string;
    alamat: string;
    lat: number;
    long: number;
    noTelp?: string;
    photos?: string[];
    website?: string;
    address_components?: any[];
  }) => void;
  onInputChange?: (value: string) => void;
  defaultValue?: string;
  label?: string;
  showMap?: boolean;
  defaultLocation?: { lat: number; lng: number };
}

declare global {
  interface Window {
    googleMapsLoaded?: boolean;
    initGoogleMaps?: () => void;
  }
}



export function GooglePlacesAutocomplete({
  onPlaceSelected,
  onInputChange,
  defaultValue = "",
  label = "Cari sekolah di Google Maps...",
}: GooglePlacesAutocompleteProps) {
  const [query, setQuery] = useState(defaultValue);

  // Sync with defaultValue if it changes from outside (e.g. after selection)
  const lastDefaultValue = useRef(defaultValue);
  useEffect(() => {
    if (defaultValue !== lastDefaultValue.current) {
      setQuery(defaultValue);
      lastDefaultValue.current = defaultValue;
    }
  }, [defaultValue]);
  const [predictions, setPredictions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load Google Maps Script using project standard loader
  useEffect(() => {
    ensureGoogleMapsLoaderConfigured();
    setScriptLoaded(true);
  }, []);

  // Close suggestions when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleInputChange = (value: string) => {
    setQuery(value);
    if (onInputChange) onInputChange(value);

    if (!value || value.length < 3) {
      setPredictions([]);
      setShowSuggestions(false);
      return;
    }

    if (!scriptLoaded) return;

    setLoading(true);

    try {
      const service = new (
        window as any
      ).google.maps.places.AutocompleteService();
      service.getPlacePredictions(
        {
          input: value,
          types: ["school"],
          componentRestrictions: { country: ["id"] },
        },
        (predictions: any[] | null, status: string) => {
          if (
            status ===
            (window as any).google.maps.places.PlacesServiceStatus.OK &&
            predictions
          ) {
            setPredictions(predictions);
            setShowSuggestions(true);
          } else {
            setPredictions([]);
            setShowSuggestions(false);
          }
          setLoading(false);
        },
      );
    } catch (error) {
      console.error("Error fetching predictions:", error);
      setLoading(false);
    }
  };

  const handleSelectPlace = async (placeId: string) => {
    if (!scriptLoaded) return;

    const service = new (window as any).google.maps.places.PlacesService(
      document.createElement("div"),
    );

    service.getDetails(
      {
        placeId,
        fields: [
          "place_id",
          "geometry",
          "name",
          "formatted_address",
          "formatted_phone_number",
          "photos",
          "website",
          "address_components",
        ],
      },
      (place: any, status: string) => {
        if (
          status ===
          (window as any).google.maps.places.PlacesServiceStatus.OK &&
          place
        ) {
          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();

          // Extract photos URLs if available
          let photos: string[] = [];
          if (place.photos && place.photos.length > 0) {
            photos = place.photos
              .slice(0, 5)
              .map((photo: any) =>
                photo.getUrl({ maxWidth: 800, maxHeight: 600 }),
              );
          }

          onPlaceSelected({
            nama: place.name || "",
            alamat: place.formatted_address || "",
            lat: lat,
            long: lng,
            noTelp: place.formatted_phone_number || "",
            photos: photos,
            website: place.website || "",
            address_components: place.address_components || [],
          });

          setQuery(place.name || "");
          setShowSuggestions(false);
          setPredictions([]);
        }
      },
    );
  };

  const handleClear = () => {
    setQuery("");
    if (onInputChange) onInputChange("");
    setPredictions([]);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => predictions.length > 0 && setShowSuggestions(true)}
          placeholder={label}
          className="pl-10 pr-10 h-12 rounded-xl border-slate-300 bg-slate-100 font-semibold focus-visible:ring-teal-500/20 focus-visible:border-teal-500"
        />
        {query && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
            onClick={handleClear}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {showSuggestions && predictions.length > 0 && (
        <div className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md">
          <div className="p-1">
            {predictions.map((prediction) => (
              <button
                key={prediction.place_id}
                type="button"
                className="relative flex w-full items-center rounded-sm px-3 py-2 text-sm text-left hover:bg-accent hover:text-accent-foreground"
                onClick={() => handleSelectPlace(prediction.place_id)}
              >
                <MapPin className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                <div className="flex flex-col">
                  <span className="font-medium">
                    {prediction.structured_formatting.main_text}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {prediction.structured_formatting.secondary_text}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover p-4 text-center text-sm">
          <div className="flex items-center justify-center gap-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            Mencari sekolah...
          </div>
        </div>
      )}
    </div>
  );
}
