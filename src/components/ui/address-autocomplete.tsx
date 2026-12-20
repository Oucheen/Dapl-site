"use client";

import { useEffect, useRef, useState } from "react";

type PlaceAutocompleteElement = HTMLElement & {
  placeholder?: string;
  includedRegionCodes?: string[];
  value?: string;
};

type GooglePlace = {
  formattedAddress?: string;
  addressComponents?: {
    types: string[];
    longText: string;
    shortText: string;
  }[];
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
  return (
    address.match(
      /\b[A-Z]{2}\s+(\d{5}(?:-\d{4})?)(?:,\s*(?:USA|United States))?\s*$/i,
    )?.[1] ?? ""
  );
}

export function AddressAutocomplete({
  onSelect,
  onEdit,
  street,
  manualInput,
}: {
  onEdit: () => void;
  street: string;
  manualInput: React.ReactNode;
  onSelect: (values: {
    street: string;
    city: string;
    state: string;
    zip: string;
    unit: string;
  }) => void;
}) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [manual, setManual] = useState(() => Boolean(street));
  const [selectionError, setSelectionError] = useState(false);
  useEffect(() => {
    if (!key || !host.current) return;
    let stopped = false;
    let widget: PlaceAutocompleteElement | undefined;
    let version = 0;
    async function setup() {
      await loadGoogleMaps(key!);
      const places = await getGoogleMaps()?.importLibrary("places");
      if (stopped || !places?.PlaceAutocompleteElement || !host.current) return;
      widget = new places.PlaceAutocompleteElement();
      widget.placeholder = "Search by street address";
      widget.includedRegionCodes = ["us"];
      widget.setAttribute("aria-label", "Search for a service address");
      widget.addEventListener("input", () => {
        version++;
        setSelectionError(false);
        onEdit();
      });
      widget.addEventListener("gmp-error", () => setSelectionError(true));
      widget.addEventListener("gmp-select", async (event) => {
        const place = (event as PlaceSelectEvent).placePrediction?.toPlace();
        if (!place) return;
        const selected = ++version;
        setSelectionError(false);
        try {
          await place.fetchFields({
            fields: ["addressComponents", "formattedAddress"],
          });
          if (stopped || selected !== version) return;
          const part = (type: string) =>
            place.addressComponents?.find((c) => c.types.includes(type));
          const get = (type: string) => part(type)?.longText || "";
          const street = [get("street_number"), get("route")]
            .filter(Boolean)
            .join(" ");
          if (!street) throw Error();
          onSelect({
            street,
            city:
              get("locality") ||
              get("postal_town") ||
              get("sublocality_level_1"),
            state: part("administrative_area_level_1")?.shortText || "",
            zip: get("postal_code") || getZipCode(place.formattedAddress || ""),
            unit: get("subpremise"),
          });
        } catch {
          if (!stopped && selected === version) setSelectionError(true);
        }
      });
      host.current.replaceChildren(widget);
      setReady(true);
    }
    setup().catch(() => {
      if (!stopped) setError(true);
    });
    return () => {
      stopped = true;
      widget?.remove();
    };
  }, [key, onEdit, onSelect]);
  const showSearch = ready && !error && !manual;
  return (
    <div className="space-y-2">
      {!showSearch && manualInput}
      <div hidden={!showSearch}>
        <label className="mb-2 block text-sm font-semibold">
          Street address
        </label>
        <div
          ref={host}
          className="rounded-xl border border-border bg-white p-1"
        />
        <p className="text-xs text-muted">
          {selectionError
            ? "Could not load this address. Try another search or enter it below."
            : "Start typing and choose an address."}
        </p>
        {showSearch && <input type="hidden" name="street" value={street} />}
      </div>
      {ready && !error && (
        <button
          type="button"
          className="text-sm font-semibold underline"
          onClick={() => setManual(!manual)}
        >
          {manual ? "Search for an address" : "Enter address manually"}
        </button>
      )}
    </div>
  );
}
