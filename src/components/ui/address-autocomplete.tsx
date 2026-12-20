"use client";

import { useEffect, useRef, useState } from "react";

type PlaceAutocompleteElement = HTMLElement & {
  placeholder?: string;
  includedRegionCodes?: string[];
  value?: string;
};

type GooglePlace = {
  formattedAddress?: string;
  fetchFields: (options: { fields: string[] }) => Promise<void>;
};

type PlacePrediction = {
  toPlace: () => GooglePlace;
};

type PlaceSelectEvent = Event & {
  placePrediction?: PlacePrediction;
};

type GooglePlacesLibrary = {
  PlaceAutocompleteElement: new () => PlaceAutocompleteElement;
};

type GoogleMaps = {
  importLibrary: (name: string) => Promise<GooglePlacesLibrary>;
};

function getGoogleMaps() {
  return (window as Window & { google?: { maps?: GoogleMaps } }).google?.maps;
}

function loadGoogleMaps(apiKey: string) {
  return new Promise<void>((resolve, reject) => {
    if (getGoogleMaps()?.importLibrary) {
      resolve();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      "script[data-dapl-google-maps]",
    );

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener(
        "error",
        () => reject(new Error("Google Maps failed to load.")),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.dataset.daplGoogleMaps = "true";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google Maps failed to load."));
    document.head.appendChild(script);
  });
}

function getZipCode(address: string) {
  return address.match(/\b[A-Z]{2}\s+(\d{5}(?:-\d{4})?)(?:,\s*(?:USA|United States))?\s*$/i)?.[1] ?? "";
}

export function AddressAutocomplete({
  name,
  placeholder,
  className,
  resetKey = 0,
  onSelect,
}: {
  name: string;
  placeholder?: string;
  className?: string;
  resetKey?: number;
  onSelect?: (selection: { address: string; zipCode: string }) => void;
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  const widgetHostRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!apiKey || !widgetHostRef.current) {
      return;
    }

    let cancelled = false;
    let widget: PlaceAutocompleteElement | null = null;

    loadGoogleMaps(apiKey)
      .then(async () => {
        const places = await getGoogleMaps()?.importLibrary("places");

        if (cancelled || !places?.PlaceAutocompleteElement || !widgetHostRef.current) {
          return;
        }

        widget = new places.PlaceAutocompleteElement();
        widget.placeholder = placeholder || "Start typing your service address";
        widget.includedRegionCodes = ["us"];
        widgetHostRef.current.replaceChildren(widget);

        widget.addEventListener("input", () => {
          setValue(widget?.value || "");
        });

        widget.addEventListener("gmp-select", async (event) => {
          const selected = event as PlaceSelectEvent;
          const place = selected.placePrediction?.toPlace();

          if (!place) {
            return;
          }

          await place.fetchFields({ fields: ["formattedAddress"] });
          const address = place.formattedAddress || widget?.value || "";
          const zipCode = getZipCode(address);

          setValue(address);
          onSelect?.({ address, zipCode });
        });

      })
      .catch(() => {
        if (!cancelled) {
          setLoadFailed(true);
        }
      });

    return () => {
      cancelled = true;
      widget?.remove();
    };
  }, [apiKey, onSelect, placeholder, resetKey]);

  if (!apiKey || loadFailed) {
    return (
      <input
        id={`${name}-input`}
        name={name}
        type="text"
        autoComplete="street-address"
        placeholder={placeholder || "Street address, city, ZIP"}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className={className}
      />
    );
  }

  return (
    <>
      <div
        ref={widgetHostRef}
        className="min-h-[50px] overflow-hidden rounded-xl border border-border bg-white px-1 py-1 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
        aria-label="Service address with Google suggestions"
        aria-busy="true"
      />
      <input type="hidden" name={name} value={value} />
    </>
  );
}
