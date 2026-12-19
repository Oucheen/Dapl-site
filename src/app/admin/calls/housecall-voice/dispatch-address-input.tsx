"use client";

import { useEffect, useId, useRef, useState } from "react";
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

export default function DispatchAddressInput({ value, apiKey, className, retryQuery, onChange, onSelect }: {
  value: string;
  apiKey?: string;
  className: string;
  retryQuery?: string;
  onChange(value: string): void;
  onSelect(address: Address): void;
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sessionToken = useRef<object>(undefined);
  const [editing, setEditing] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [result, setResult] = useState<{ query: string; options: Prediction[]; error?: string }>();
  const query = retryQuery?.trim() || (editing ? value.trim() : "");
  const options = result?.query === query ? result.options : [];
  const message = result?.query === query ? result.error : undefined;

  useEffect(() => {
    if (!retryQuery) return;
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [retryQuery]);

  useEffect(() => {
    if (!apiKey || query.length < 4) return;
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
        if (!cancelled) setResult({
          query, options: suggestions.flatMap(({ placePrediction }) => placePrediction ? [placePrediction] : []),
          ...(suggestions.length === 0 && { error: "No address suggestions. Add a city or ZIP, or edit the address manually." }),
        });
      } catch {
        if (!cancelled) setResult({ query, options: [], error: "Address suggestions are unavailable. You can still edit the address manually." });
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [apiKey, query]);

  async function choose(prediction: Prediction) {
    setSelecting(true);
    try {
      const place = prediction.toPlace();
      await place.fetchFields({ fields: ["formattedAddress", "addressComponents"] });
      const part = (type: string, short = false) => {
        const component = place.addressComponents?.find(({ types }) => types.includes(type));
        return (short ? component?.shortText : component?.longText) ?? "";
      };
      const postalCode = part("postal_code");
      const suffix = part("postal_code_suffix");
      onSelect({
        address: place.formattedAddress || prediction.text.toString(),
        street: [part("street_number"), part("route", true) || part("route")].filter(Boolean).join(" "),
        city: part("locality") || part("postal_town") || part("sublocality_level_1"),
        state: part("administrative_area_level_1", true),
        zip: postalCode && suffix ? postalCode + "-" + suffix : postalCode,
        unit: part("subpremise"),
      });
      setEditing(false);
      setResult(undefined);
    } catch {
      setResult({ query, options, error: "Could not load that address. Try again or enter it manually." });
    } finally {
      sessionToken.current = undefined;
      setSelecting(false);
    }
  }

  return (
    <div ref={panel} className="space-y-1">
      <label className="block text-sm font-bold" htmlFor={id}>Service address</label>
      <input id={id} className={className} value={value} autoComplete="off" disabled={selecting}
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
      {options.length > 0 && (
        <div ref={list} role="group" aria-label="Google address suggestions" className="rounded-lg border border-border bg-white py-1">
          {options.map((option) => (
            <button key={option.placeId} type="button" disabled={selecting} onClick={() => void choose(option)}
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
