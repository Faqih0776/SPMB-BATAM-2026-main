"use client";

import { useEffect, useRef, useState } from "react";
import { importLibrary } from "@googlemaps/js-api-loader";
import { Input } from "@/components/ui/input";
import { ensureGoogleMapsLoaderConfigured } from "@/lib/google-maps-loader";

interface GooglePlacesAutocompleteProps {
  value?: string;
  onChange: (value: string) => void;
  onPlaceSelect?: (place: google.maps.places.PlaceResult) => void;
  placeholder?: string;
  className?: string;
  types?: string[];
}

export function GooglePlacesAutocomplete({
  value,
  onChange,
  onPlaceSelect,
  placeholder,
  className,
  types = ["school"], // Default to schools
}: GooglePlacesAutocompleteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputValue, setInputValue] = useState(value || "");
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);

  useEffect(() => {
    setInputValue(value || "");
  }, [value]);

  useEffect(() => {
    ensureGoogleMapsLoaderConfigured();

    importLibrary("places").then(({ Autocomplete }) => {
      if (!inputRef.current) return;

      // Prevent re-initialization
      if (autocompleteRef.current) return;

      const autocomplete = new Autocomplete(inputRef.current, {
        types: types,
        componentRestrictions: { country: "id" }, // Restrict to Indonesia
        fields: ["name", "formatted_address", "geometry", "place_id"],
      });

      autocompleteRef.current = autocomplete;

      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        if (place.name) {
          const newValue = place.name;
          setInputValue(newValue);
          onChange(newValue);
          if (onPlaceSelect) {
            onPlaceSelect(place);
          }
        }
      });
    }).catch((e: any) => {
      console.error("Failed to load Google Maps API", e);
    });
  }, [types, onChange]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    onChange(newValue);
  };

  return (
    <Input
      ref={inputRef}
      type="text"
      value={inputValue}
      onChange={handleInputChange}
      placeholder={placeholder}
      className={className}
    />
  );
}
