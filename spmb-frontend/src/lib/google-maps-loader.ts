"use client";

import { setOptions } from "@googlemaps/js-api-loader";

let googleMapsLoaderConfigured = false;

export function ensureGoogleMapsLoaderConfigured() {
  if (googleMapsLoaderConfigured) {
    return;
  }

  setOptions({
    key: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY as string,
    v: "weekly",
    libraries: ["places"],
  });

  googleMapsLoaderConfigured = true;
}
