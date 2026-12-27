"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { loadGoogleMaps } from "@/components/admin/dispatch-map";
import type { Fields } from "@/lib/housecall-voice";

type Address = Pick<Fields, "address" | "street" | "city" | "state" | "zip" | "unit">;
type Place = {
  formattedAddress?: string;
  addressComponents?: { types: string[]; longText?: string; shortText?: string }[];
  fetchFields: (options: { fields: string[] }) => Promise<unknown>;
};
type Prediction = { text: { toString(): string }; toPlace(): Place; placeId: string };
type PlacesLibrary = {
  AutocompleteSessionToken: new () => object;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (request: {
      input: string; includedRegionCodes: string[]; includedPrimaryTypes: string[]; sessionToken: object;
    }) => Promise<{ suggestions: { placePrediction?: Prediction | null }[] }>;
  };
};

async function placeAddress(prediction: Prediction): Promise<Address> {
  const place = prediction.toPlace();
  await place.fetchFields({ fields: ["formattedAddress", "addressComponents"] });
  const part = (type: string, short = false) => {
    const component = place.addressComponents?.find(({ types }) => types.includes(type));
    return (short ? component?.shortText : component?.longText) ?? "";
  };
  const postalCode = part("postal_code");
  const suffix = part("postal_code_suffix");
  return {
    address: place.formattedAddress || prediction.text.toString(),
    street: [part("street_number"), part("route", true) || part("route")].filter(Boolean).join(" "),
    city: part("locality") || part("postal_town") || part("sublocality_level_1"),
    state: part("administrative_area_level_1", true),
    zip: postalCode && suffix ? postalCode + "-" + suffix : postalCode,
    unit: part("subpremise"),
  };
}

const abbreviations: Record<string, string> = {
  road: "rd", street: "st", drive: "dr", avenue: "ave", boulevard: "blvd", lane: "ln",
  court: "ct", highway: "hwy", circle: "cir", north: "n", south: "s", east: "e", west: "w",
};

function normalize(text: string) {
  return text.toLowerCase().replace(/[.,]/g, " ").trim().split(/\s+/)
    .map((word) => abbreviations[word] ?? word).join(" ");
}

function exactMatch(input: Partial<Address>, place: Address) {
  return !!input.street && /^\d/.test(input.street) && !!input.city && !!input.state && !!place.zip &&
    normalize(input.street) === normalize(place.street) && normalize(input.city) === normalize(place.city) &&
    normalize(input.state) === normalize(place.state) &&
    (!input.zip || input.zip === place.zip || input.zip === place.zip.split("-")[0]) &&
    (!place.unit || normalize(input.unit || "") === normalize(place.unit));
}

export default function DispatchAddressInput({ value, apiKey, className, initialAddress, paused, onChange, onSelect }: {
  value: string;
  apiKey?: string;
  className: string;
  initialAddress?: Partial<Address>;
  paused: boolean;
  onChange(value: string): void;
  onSelect(address: Address, exact: boolean): void;
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const sessionToken = useRef<object>(undefined);
  const [editing, setEditing] = useState(false);
  const [selection, setSelection] = useState<Prediction>();
  const accept = useEffectEvent(onSelect);
  const [result, setResult] = useState<{ query: string; options: Prediction[]; error?: string }>();
  const query = initialAddress
    ? (initialAddress.street && initialAddress.city && initialAddress.state
      ? [initialAddress.street, initialAddress.city, initialAddress.state, initialAddress.zip].filter(Boolean).join(", ")
      : initialAddress.address || initialAddress.street || "").trim()
    : editing ? value.trim() : "";
  const options = result?.query === query ? result.options : [];
  const message = result?.query === query ? result.error : undefined;

  useEffect(() => {
    if (paused || !apiKey || query.length < 4 || selection) return;
    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      try {
        await loadGoogleMaps(apiKey);
        const maps = (window as Window & { google?: { maps?: { importLibrary(name: string): Promise<PlacesLibrary> } } }).google?.maps;
        const places = await maps?.importLibrary("places");
        if (cancelled) return;
        if (!places) throw new Error("Google Places did not load.");
        sessionToken.current ??= new places.AutocompleteSessionToken();
        const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query, includedRegionCodes: ["us"], includedPrimaryTypes: ["street_address", "premise", "subpremise"],
          sessionToken: sessionToken.current,
        });
        if (cancelled) return;
        const options = suggestions.flatMap(({ placePrediction }) => placePrediction ? [placePrediction] : []);
        if (initialAddress && options.length === 1) {
          const place = await placeAddress(options[0]).catch(() => undefined);
          if (cancelled) return;
          sessionToken.current = undefined;
          if (place && exactMatch(initialAddress, place)) {
            accept(place, true);
            return;
          }
        }
        setResult({
          query, options,
          ...(options.length === 0 && { error: "No address suggestions. Add a city or ZIP, or edit the address manually." }),
        });
      } catch {
        if (!cancelled) setResult({ query, options: [], error: "Address suggestions are unavailable. You can still edit the address manually." });
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [apiKey, query, initialAddress, paused, selection]);

  useEffect(() => {
    if (!selection || paused) return;
    let cancelled = false;
    placeAddress(selection).then((place) => {
      if (cancelled) return;
      sessionToken.current = undefined;
      setSelection(undefined);
      setEditing(false);
      setResult(undefined);
      accept(place, false);
    }).catch(() => {
      if (cancelled) return;
      setSelection(undefined);
      setResult({ query, options: [], error: "Could not load that address. Try again or enter it manually." });
    });
    return () => { cancelled = true; };
  }, [selection, paused, query]);

  return (
    <div className="min-w-0 space-y-1">
      <label className="block text-sm font-bold" htmlFor={id}>Street</label>
      <input id={id} className={className} value={value} autoComplete="off" disabled={!!selection}
        onChange={(event) => {
          onChange(event.target.value);
          setEditing(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && options.length) {
            event.preventDefault();
            list.current?.querySelector("button")?.focus();
          }
        }} />
      {query.length >= 4 && !paused && !apiKey && <p className="text-xs text-muted">Enter the address manually. Google Places is unavailable.</p>}
      {apiKey && query.length >= 4 && !paused && (selection || result?.query !== query) &&
        <p role="status" className="text-xs text-muted">Searching Google Maps…</p>}
      {options.length > 0 && (
        <div ref={list} role="group" aria-label="Google address suggestions" className="rounded-lg border border-border bg-white py-1">
          {options.map((option) => (
            <button key={option.placeId} type="button" disabled={!!selection} onClick={() => setSelection(option)}
              className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50 focus-visible:bg-slate-100">
              {option.text.toString()}
            </button>
          ))}
          <p className="border-t border-border px-3 pt-1 text-xs text-muted" translate="no">Google Maps</p>
        </div>
      )}
      {message && <p role="status" className="text-xs text-muted">{message}</p>}
    </div>
  );
}
