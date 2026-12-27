"use client";

import { createContext, type FormEvent, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CheckPrice } from "./dispatch-prices";
import Link from "next/link";

export type DispatchMapJob = {
  id: string;
  name: string;
  address: string;
  technician: string;
  time: string;
  source?: "hcp" | "manual";
  sequence?: number;
  sortKey?: number;
  markerIcon?: string;
  markerColor?: string;
};

type GoogleMapApi = {
  maps: {
    importLibrary: (name: "geometry") => Promise<{ encoding: { decodePath(value: string): GoogleLatLng[] } }>;
    Polyline: new (options: Record<string, unknown>) => GooglePolygon;
    Map: new (element: HTMLElement, options: Record<string, unknown>) => GoogleMapInstance;
    Marker: new (options: Record<string, unknown>) => GoogleMarker;
    InfoWindow: new (options?: Record<string, unknown>) => GoogleInfoWindow;
    Geocoder: new () => GoogleGeocoder;
    LatLngBounds: new () => GoogleBounds;
    Polygon: new (options: Record<string, unknown>) => GooglePolygon;
    Size: new (width: number, height: number) => unknown;
    Point: new (x: number, y: number) => unknown;
  };
};

type GoogleMapInstance = {
  fitBounds: (bounds: GoogleBounds, padding?: number) => void;
  panTo: (center: { lat: number; lng: number }) => void;
  setCenter: (center: { lat: number; lng: number }) => void;
  setZoom: (zoom: number) => void;
};
type GoogleMarker = { addListener: (event: string, callback: () => void) => void; setMap: (map: GoogleMapInstance | null) => void };
type GoogleInfoWindow = { open: (options: { map: GoogleMapInstance; anchor: GoogleMarker }) => void; setContent: (content: string) => void };
type GoogleGeocoder = {
  geocode: (
    request: { address: string },
    callback: (
      results: Array<{ geometry: { location: unknown; bounds?: GoogleBounds; viewport?: GoogleBounds } }> | null,
      status: string,
    ) => void,
  ) => void;
};
type GoogleLatLng = { lat: () => number; lng: () => number };
type GoogleBounds = { extend: (location: unknown) => void; getCenter: () => GoogleLatLng; isEmpty?: () => boolean };
type GooglePolygon = { setMap: (map: GoogleMapInstance | null) => void };

type ZipBoundaryResponse = {
  label?: string;
  features?: Array<{
    geometry?: {
      type?: "Polygon" | "MultiPolygon";
      coordinates?: number[][][] | number[][][][];
    };
  }>;
};

type CitySuggestion = {
  name: string;
  state: string;
  label: string;
};

declare global {
  interface Window {
    google?: GoogleMapApi;
  }
}

const DEFAULT_MAX_MARKERS = 2;
const DEFAULT_MAP_CENTER = { lat: 35.2271, lng: -80.8431 };
const StopLocations = createContext<ReadonlyMap<string, unknown>>(new Map());

export function DraftMap({ address, apiKey, jobs, route }: {
  address: string; apiKey?: string; jobs: DispatchMapJob[]; route?: string;
}) {
  const locations = useContext(StopLocations);
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<GoogleMapInstance>();
  const [error, setError] = useState("");
  const [pin, setPin] = useState<{ address: string; point?: unknown }>();
  const point = pin?.address === address ? pin.point : undefined;

  useEffect(() => {
    if (!apiKey) return;
    let active = true;
    loadGoogleMaps(apiKey).then(() => {
      if (!active || !container.current || !window.google) return;
      setMap(new window.google.maps.Map(container.current, {
        center: DEFAULT_MAP_CENTER, zoom: 10, mapTypeControl: false, streetViewControl: false,
        fullscreenControl: false, gestureHandling: "greedy",
      }));
    }).catch(() => { if (active) setError("Map unavailable"); });
    return () => { active = false; };
  }, [apiKey]);

  useEffect(() => {
    if (!map || !address) return;
    let active = true;
    const timer = window.setTimeout(() => {
      const maps = window.google?.maps;
      if (!maps) return;
      new maps.Geocoder().geocode({ address }, (results, status) => {
        if (active) setPin({ address, point: status === "OK" ? results?.[0]?.geometry.location : undefined });
      });
    }, 500);
    return () => { active = false; window.clearTimeout(timer); };
  }, [address, map]);

  useEffect(() => {
    const maps = window.google?.maps;
    if (!map || !maps) return;
    const bounds = new maps.LatLngBounds();
    const markers: GoogleMarker[] = [];
    const info = new maps.InfoWindow();
    let line: GooglePolygon | undefined;
    let active = true;
    for (const job of jobs) {
      const position = locations.get(job.address);
      if (!position) continue;
      const title = [job.time, job.technician, job.address].filter(Boolean).join(" · ");
      const marker = new maps.Marker({ map, position, title, icon: job.markerIcon });
      marker.addListener("click", () => {
        info.setContent(escapeSvgText(title));
        info.open({ map, anchor: marker });
      });
      markers.push(marker);
      if (!route) bounds.extend(position);
    }
    if (point) {
      bounds.extend(point);
      markers.push(new maps.Marker({ map, position: point, title: address, zIndex: 10000,
        label: { text: "N", color: "white", fontWeight: "bold" } }));
    }
    if (route) {
      maps.importLibrary("geometry").then(({ encoding }) => {
        if (!active) return;
        const path = encoding.decodePath(route);
        line = new maps.Polyline({ map, path, strokeColor: "#155eef", strokeWeight: 5 });
        path.forEach((p) => bounds.extend(p));
        map.fitBounds(bounds, 50);
      }).catch(() => { if (active) setError("Route preview unavailable"); });
    } else if (markers.length) {
      map.fitBounds(bounds, 50);
      if (markers.length === 1) map.setZoom(15);
    }
    return () => {
      active = false;
      line?.setMap(null);
      markers.forEach((marker) => marker.setMap(null));
    };
  }, [map, jobs, locations, address, point, route]);

  return <>
    <div className="px-4 py-3 text-sm">
      <strong className="text-red-700">New job · N</strong>
      <p role="status">{!apiKey ? "Map unavailable" : error || (!address ? "Enter the service address" :
        point ? address : pin?.address === address ? "Address not located" : "Locating address…")}</p>
    </div>
    <div ref={container} aria-label="New job and Dispatch stops" className="min-h-48 flex-1 bg-slate-100" />
  </>;
}
const ZIP_HIGHLIGHT_DURATION = 5000;

function getBoundaryPaths(boundary: ZipBoundaryResponse) {
  const paths: number[][][] = [];

  for (const feature of boundary.features ?? []) {
    if (feature.geometry?.type === "MultiPolygon") {
      const polygons = feature.geometry.coordinates as number[][][][] | undefined;
      polygons?.forEach((polygon) => paths.push(...polygon));
    } else {
      const polygon = feature.geometry?.coordinates as number[][][] | undefined;
      paths.push(...(polygon ?? []));
    }
  }

  return paths;
}

function getMarkerLabel(job: DispatchMapJob, index: number) {
  const technician = job.technician
    .split(",")
    .map((person) => person.trim().split(/\s+/)[0])
    .filter(Boolean)
    .join(", ");
  return `${job.sequence ?? index + 1} · ${job.time} · ${technician}`;
}

function escapeSvgText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function getMarkerIcon(job: DispatchMapJob, index: number) {
  const label = getMarkerLabel(job, index);
  const color = job.markerColor || "#0f172a";
  const width = Math.min(420, Math.max(190, Math.round(label.length * 8.3 + 26)));
  const height = 58;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect x="2" y="2" width="${width - 4}" height="35" rx="9" fill="#ffffff" fill-opacity="0.97" stroke="${color}" stroke-width="4"/><text x="13" y="25" fill="#0f172a" font-family="Arial, sans-serif" font-size="16" font-weight="700">${escapeSvgText(label)}</text><circle cx="${Math.round(width / 2)}" cy="48" r="9" fill="${color}" stroke="#ffffff" stroke-width="3"/></svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function loadGoogleMaps(apiKey: string) {
  return new Promise<void>((resolve, reject) => {
    if (window.google?.maps) {
      resolve();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>("script[data-dapl-google-maps]");

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener("error", () => reject(new Error("Google Maps failed to load.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.dataset.daplGoogleMaps = "true";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google Maps failed to load."));
    document.head.appendChild(script);
  });
}

export function AddressMapPreview({ address, apiKey }: { address: string; apiKey?: string }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "no-result" | "unavailable">("loading");

  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: "nearest" });
    if (!apiKey) return;
    let cancelled = false;
    let marker: GoogleMarker | undefined;

    loadGoogleMaps(apiKey).then(() => {
      const maps = window.google?.maps;
      if (cancelled || !maps) return;
      new maps.Geocoder().geocode({ address }, (results, status) => {
        if (cancelled || !mapRef.current) return;
        const location = results?.[0]?.geometry.location;
        if (status !== "OK" || !location) {
          setState(status === "ZERO_RESULTS" ? "no-result" : "unavailable");
          return;
        }
        const map = new maps.Map(mapRef.current, {
          center: location, zoom: 17, mapTypeControl: false, streetViewControl: false,
          fullscreenControl: false, gestureHandling: "cooperative",
        });
        marker = new maps.Marker({ map, position: location, title: address });
        setState("ready");
      });
    }).catch(() => {
      if (!cancelled) setState("unavailable");
    });

    return () => {
      cancelled = true;
      marker?.setMap(null);
    };
  }, [address, apiKey]);

  const status = !apiKey || state === "unavailable" ? "Map preview is unavailable." :
    state === "no-result" ? "Google Maps could not locate this address." :
    state === "loading" ? "Loading address preview…" : "";

  return (
    <div ref={panelRef} id="call-address-map" className="space-y-2 rounded-lg border border-border p-3">
      <p className="text-sm font-bold">{address}</p>
      {status && <p role="status" className="text-sm text-muted">{status}</p>}
      <div ref={mapRef} hidden={!apiKey || state === "no-result" || state === "unavailable"}
        aria-label="Service address on Google Maps" className="h-64 w-full rounded-lg bg-slate-100" />
    </div>
  );
}

export function DispatchMap({ jobs, apiKey, maxMarkers = DEFAULT_MAX_MARKERS, maxMarkersPerTechnician, allowedZipCodes, zipCodesReady, toolbarAction }: {
  jobs: DispatchMapJob[];
  apiKey?: string;
  maxMarkers?: number;
  maxMarkersPerTechnician?: number;
  allowedZipCodes: string[];
  zipCodesReady: boolean;
  toolbarAction?: ReactNode;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<GoogleMapInstance | null>(null);
  const [locations, setLocations] = useState(() => new Map<string, unknown>());
  const geocoderRef = useRef<GoogleGeocoder | null>(null);
  const baseBoundsRef = useRef<GoogleBounds | null>(null);
  const baseCenterRef = useRef<{ lat: number; lng: number } | null>(null);
  const zipPolygonsRef = useRef<GooglePolygon[]>([]);
  const zipResetTimerRef = useRef<number | null>(null);
  const zipFitTimerRef = useRef<number | null>(null);
  const [error, setError] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [zipState, setZipState] = useState<"idle" | "valid" | "invalid">("idle");
  const [zipMessage, setZipMessage] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [cityState, setCityState] = useState<"idle" | "valid" | "invalid">("idle");
  const [cityMessage, setCityMessage] = useState("");
  const [citySuggestions, setCitySuggestions] = useState<CitySuggestion[]>([]);
  const [citySuggestionsOpen, setCitySuggestionsOpen] = useState(false);
  const visibleJobs = useMemo(
    () => {
      const usableJobs = jobs
        .filter((job) => job.address && !job.address.toLowerCase().startsWith("address pending"))
        .sort((left, right) => (left.sortKey ?? Number.MAX_SAFE_INTEGER) - (right.sortKey ?? Number.MAX_SAFE_INTEGER));

      if (!maxMarkersPerTechnician) {
        return usableJobs.slice(0, maxMarkers);
      }

      const counts = new Map<string, number>();

      return usableJobs.filter((job) => {
        const count = counts.get(job.technician) || 0;

        if (count >= maxMarkersPerTechnician) {
          return false;
        }

        counts.set(job.technician, count + 1);
        return true;
      });
    },
    [jobs, maxMarkers, maxMarkersPerTechnician],
  );
  const technicianGroups = useMemo(() => {
    const groups = new Map<string, { technician: string; color?: string; jobs: DispatchMapJob[] }>();

    for (const job of visibleJobs) {
      const current = groups.get(job.technician);

      if (current) {
        current.jobs.push(job);
      } else {
        groups.set(job.technician, {
          technician: job.technician,
          color: job.markerColor,
          jobs: [job],
        });
      }
    }

    return Array.from(groups.values());
  }, [visibleJobs]);

  useEffect(() => {
    const query = cityQuery.trim();

    if (query.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/city-search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error("City search failed");
          }

          return (await response.json()) as { suggestions?: CitySuggestion[] };
        })
        .then((data) => {
          setCitySuggestions(data.suggestions ?? []);
          setCitySuggestionsOpen(true);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setCitySuggestions([]);
            setCitySuggestionsOpen(false);
          }
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cityQuery]);

  useEffect(() => {
    if (!apiKey || !mapRef.current) {
      return;
    }

    let cancelled = false;

    loadGoogleMaps(apiKey)
      .then(() => {
        if (cancelled || !mapRef.current || !window.google?.maps) {
          return;
        }

        const googleMaps = window.google.maps;
        const map = new googleMaps.Map(mapRef.current, {
          center: DEFAULT_MAP_CENTER,
          zoom: 10,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        const bounds = new googleMaps.LatLngBounds();
        const geocoder = new googleMaps.Geocoder();
        mapInstanceRef.current = map;
        geocoderRef.current = geocoder;
        let remaining = visibleJobs.length;
        let found = 0;

        visibleJobs.forEach((job, index) => {
          geocoder.geocode({ address: job.address }, (results, status) => {
            if (cancelled) {
              return;
            }

            if (status === "OK" && results?.[0]) {
              const position = results[0].geometry.location;
              if (toolbarAction) setLocations((current) => new Map(current).set(job.address, position));
              const marker = new googleMaps.Marker({
                map,
                position: results[0].geometry.location,
                title: `${job.sequence ?? index + 1}. ${job.name} · ${job.time} · ${getMarkerLabel(job, index).split(" · ").slice(2).join(" · ")}`,
                icon: {
                  url: getMarkerIcon(job, index),
                  scaledSize: new googleMaps.Size(
                    Math.min(420, Math.max(190, Math.round(getMarkerLabel(job, index).length * 8.3 + 26))),
                    58,
                  ),
                  anchor: new googleMaps.Point(
                    Math.min(420, Math.max(190, Math.round(getMarkerLabel(job, index).length * 8.3 + 26))) / 2,
                    58,
                  ),
                },
              });
              const infoWindow = new googleMaps.InfoWindow();
              infoWindow.setContent(`<strong>${getMarkerLabel(job, index).split(" · ").slice(2).join(" · ")}</strong><br>${job.time}<br>${job.name}<br>${job.address}`);
              marker.addListener("click", () => infoWindow.open({ map, anchor: marker }));
              bounds.extend(results[0].geometry.location);
              found += 1;
            }

            remaining -= 1;

            if (!remaining && found) {
              baseBoundsRef.current = bounds;
              const center = bounds.getCenter();
              baseCenterRef.current = { lat: center.lat(), lng: center.lng() };
              map.fitBounds(bounds, 48);
            }
          });
        });
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Google Maps could not be loaded.");
        }
      });

    return () => {
      cancelled = true;
      if (zipResetTimerRef.current !== null) {
        window.clearTimeout(zipResetTimerRef.current);
        zipResetTimerRef.current = null;
      }
      if (zipFitTimerRef.current !== null) {
        window.clearTimeout(zipFitTimerRef.current);
        zipFitTimerRef.current = null;
      }
      zipPolygonsRef.current.forEach((polygon) => polygon.setMap(null));
      zipPolygonsRef.current = [];
      mapInstanceRef.current = null;
      geocoderRef.current = null;
      baseBoundsRef.current = null;
      baseCenterRef.current = null;
    };
  }, [apiKey, visibleJobs, toolbarAction]);

  function clearZoneHighlight() {
    if (zipResetTimerRef.current !== null) {
      window.clearTimeout(zipResetTimerRef.current);
      zipResetTimerRef.current = null;
    }
    if (zipFitTimerRef.current !== null) {
      window.clearTimeout(zipFitTimerRef.current);
      zipFitTimerRef.current = null;
    }
    zipPolygonsRef.current.forEach((polygon) => polygon.setMap(null));
    zipPolygonsRef.current = [];
  }

  function handleZipSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedZip = zipCode.trim();

    if (!/^\d{5}(?:-\d{4})?$/.test(normalizedZip)) {
      setZipState("invalid");
      setZipMessage("Enter a valid ZIP code.");
      return;
    }

    const map = mapInstanceRef.current;
    const googleMaps = window.google?.maps;

    if (!map || !googleMaps) {
      setZipState("invalid");
      setZipMessage("Map is still loading.");
      return;
    }

    if (!zipCodesReady) {
      setZipState("invalid");
      setZipMessage("Configure ZIP codes in CRM settings");
      return;
    }

    clearZoneHighlight();
    setCityState("idle");
    setCityMessage("");
    setZipState("idle");
    setZipMessage("Checking ZIP...");

    fetch(`/api/service-zip-boundary?zip=${encodeURIComponent(normalizedZip.slice(0, 5))}`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("ZIP zone not found");
        }

        return (await response.json()) as ZipBoundaryResponse;
      })
      .then((boundary) => {
        const paths = getBoundaryPaths(boundary);

        if (!paths.length) {
          throw new Error("ZIP zone not found");
        }

        const zipIsAllowed = allowedZipCodes.includes(normalizedZip.slice(0, 5));
        const zoneColor = zipIsAllowed ? "#16a34a" : "#dc2626";
        const bounds = new googleMaps.LatLngBounds();
        const polygons = paths.map((path) => {
          const points = path.map(([lng, lat]) => ({ lat, lng }));

          points.forEach((point) => bounds.extend(point));

          return new googleMaps.Polygon({
            paths: points,
            fillColor: zoneColor,
            fillOpacity: 0.24,
            strokeColor: zoneColor,
            strokeOpacity: 0.95,
            strokeWeight: 3,
            map,
          });
        });

        zipPolygonsRef.current = polygons;
        const zoneCenter = bounds.getCenter();
        const center = { lat: zoneCenter.lat(), lng: zoneCenter.lng() };
        map.panTo(center);
        zipFitTimerRef.current = window.setTimeout(() => {
          map.fitBounds(bounds, 48);
          zipFitTimerRef.current = null;
        }, 350);
        setZipState(zipIsAllowed ? "valid" : "invalid");
        setZipMessage(zipIsAllowed ? `${normalizedZip.slice(0, 5)} · service area` : `${normalizedZip.slice(0, 5)} · outside service area`);
        zipResetTimerRef.current = window.setTimeout(() => {
          zipPolygonsRef.current.forEach((polygon) => polygon.setMap(null));
          zipPolygonsRef.current = [];
          if (baseBoundsRef.current) {
            if (baseCenterRef.current) {
              map.panTo(baseCenterRef.current);
              zipFitTimerRef.current = window.setTimeout(() => {
                if (baseBoundsRef.current) {
                  map.fitBounds(baseBoundsRef.current, 48);
                }
                zipFitTimerRef.current = null;
              }, 350);
            } else {
              map.fitBounds(baseBoundsRef.current, 48);
            }
          } else {
            map.setCenter(DEFAULT_MAP_CENTER);
            map.setZoom(10);
          }
          setZipMessage("");
          setZipState("idle");
          zipResetTimerRef.current = null;
        }, ZIP_HIGHLIGHT_DURATION);
      })
      .catch((caught) => {
        setZipState("invalid");
        setZipMessage(caught instanceof Error ? caught.message : "ZIP zone not found");
      });
  }

  function handleCitySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedCity = cityQuery.trim();

    if (normalizedCity.length < 2) {
      setCityState("invalid");
      setCityMessage("Enter a city name.");
      return;
    }

    const map = mapInstanceRef.current;
    const googleMaps = window.google?.maps;

    if (!map || !googleMaps) {
      setCityState("invalid");
      setCityMessage("Map is still loading.");
      return;
    }

    clearZoneHighlight();
    setZipState("idle");
    setZipMessage("");
    setCitySuggestionsOpen(false);
    setCityState("idle");
    setCityMessage("Checking city...");

    fetch(`/api/city-boundary?city=${encodeURIComponent(normalizedCity)}`)
      .then(async (response) => {
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(data?.error || "City boundary not found");
        }

        return (await response.json()) as ZipBoundaryResponse;
      })
      .then((boundary) => {
        const paths = getBoundaryPaths(boundary);

        if (!paths.length) {
          throw new Error("City boundary not found");
        }

        const zoneColor = "#2563eb";
        const bounds = new googleMaps.LatLngBounds();
        const polygons = paths.map((path) => {
          const points = path.map(([lng, lat]) => ({ lat, lng }));

          points.forEach((point) => bounds.extend(point));

          return new googleMaps.Polygon({
            paths: points,
            fillColor: zoneColor,
            fillOpacity: 0.22,
            strokeColor: zoneColor,
            strokeOpacity: 0.95,
            strokeWeight: 4,
            map,
          });
        });

        zipPolygonsRef.current = polygons;
        const cityCenter = bounds.getCenter();
        map.panTo({ lat: cityCenter.lat(), lng: cityCenter.lng() });
        zipFitTimerRef.current = window.setTimeout(() => {
          map.fitBounds(bounds, 48);
          zipFitTimerRef.current = null;
        }, 350);
        setCityState("valid");
        setCityMessage(`${boundary.label || normalizedCity} · city area`);
        zipResetTimerRef.current = window.setTimeout(() => {
          clearZoneHighlight();
          if (baseCenterRef.current) {
            map.panTo(baseCenterRef.current);
            zipFitTimerRef.current = window.setTimeout(() => {
              if (baseBoundsRef.current) {
                map.fitBounds(baseBoundsRef.current, 48);
              }
              zipFitTimerRef.current = null;
            }, 350);
          } else if (baseBoundsRef.current) {
            map.fitBounds(baseBoundsRef.current, 48);
          } else {
            map.setCenter(DEFAULT_MAP_CENTER);
            map.setZoom(10);
          }
          setCityMessage("");
          setCityState("idle");
          zipResetTimerRef.current = null;
        }, ZIP_HIGHLIGHT_DURATION);
      })
      .catch((caught) => {
        setCityState("invalid");
        setCityMessage(caught instanceof Error ? caught.message : "City boundary not found");
      });
  }

  if (!apiKey) {
    return (
      <div className="rounded-2xl border border-dashed border-primary/20 bg-primary/5 p-6 text-sm font-bold text-muted">
        {toolbarAction && <div className="mb-3">{toolbarAction}</div>}
        To show all jobs directly on this page, add the restricted public environment variable <code className="rounded bg-white px-1.5 py-0.5 text-primary">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in Vercel. The address list and Google Maps links remain available without it.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-xl font-black text-primary">Jobs on map</h2>
          <p className="mt-1 text-xs font-bold text-muted">
            {maxMarkersPerTechnician
              ? `Grouped by technician · up to ${maxMarkersPerTechnician} addresses per selected technician.`
              : `Showing up to ${maxMarkers} addresses on the current Dispatch view.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <StopLocations.Provider value={locations}>{toolbarAction}</StopLocations.Provider>
          <CheckPrice />
          <Link href="/admin/service-zip-codes" prefetch={false} className="rounded-full border border-primary/15 bg-white px-3 py-2 text-xs font-black text-primary transition hover:bg-primary/5">Manage ZIP codes</Link>
          <form onSubmit={handleZipSubmit} className="flex items-center gap-2">
            <label htmlFor="dispatch-zip-check" className="sr-only">Check ZIP code</label>
            <input
              id="dispatch-zip-check"
              value={zipCode}
              onChange={(event) => setZipCode(event.target.value.replace(/[^\d-]/g, "").slice(0, 10))}
              placeholder="ZIP code"
              inputMode="numeric"
              className={`w-28 rounded-full border px-3 py-2 text-xs font-bold outline-none transition focus:ring-2 focus:ring-primary/20 ${zipState === "valid" ? "border-green-600 bg-green-50 text-green-800" : zipState === "invalid" ? "border-red-500 bg-red-50 text-red-800" : "border-border bg-white text-foreground"}`}
            />
            <button type="submit" className="rounded-full bg-primary px-3 py-2 text-xs font-black text-primary-foreground">Check ZIP</button>
          </form>
          <form onSubmit={handleCitySubmit} className="flex items-center gap-2">
            <label htmlFor="dispatch-city-check" className="sr-only">Check city</label>
            <div className="relative">
              <input
                id="dispatch-city-check"
                value={cityQuery}
                onChange={(event) => {
                  setCityQuery(event.target.value.slice(0, 100));
                  if (event.target.value.trim().length < 2) {
                    setCitySuggestions([]);
                    setCitySuggestionsOpen(false);
                  }
                  setCityState("idle");
                  setCityMessage("");
                }}
                onFocus={() => setCitySuggestionsOpen(citySuggestions.length > 0)}
                placeholder="City, State"
                autoComplete="off"
                className={`w-36 rounded-full border px-3 py-2 text-xs font-bold outline-none transition focus:ring-2 focus:ring-primary/20 ${cityState === "valid" ? "border-blue-600 bg-blue-50 text-blue-800" : cityState === "invalid" ? "border-red-500 bg-red-50 text-red-800" : "border-border bg-white text-foreground"}`}
              />
              {citySuggestionsOpen && citySuggestions.length ? (
                <div className="absolute right-0 top-full z-20 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-white p-1 shadow-xl">
                  {citySuggestions.map((suggestion) => (
                    <button
                      key={suggestion.label}
                      type="button"
                      onClick={() => {
                        setCityQuery(suggestion.label);
                        setCitySuggestionsOpen(false);
                      }}
                      className="block w-full rounded-lg px-3 py-2 text-left text-xs font-bold text-primary hover:bg-slate-50"
                    >
                      {suggestion.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <button type="submit" className="rounded-full border border-primary/20 bg-white px-3 py-2 text-xs font-black text-primary hover:bg-primary/5">Check city</button>
          </form>
          {!zipCodesReady ? <span className="text-xs font-black text-red-600">Configure ZIP codes first</span> : zipMessage ? <span className={`text-xs font-black ${zipState === "valid" ? "text-green-700" : zipState === "invalid" ? "text-red-600" : "text-muted"}`}>{zipMessage}</span> : null}
          {cityMessage ? <span className={`text-xs font-black ${cityState === "valid" ? "text-blue-700" : cityState === "invalid" ? "text-red-600" : "text-muted"}`}>{cityMessage}</span> : null}
          {error ? <span className="text-xs font-bold text-accent">{error}</span> : null}
        </div>
      </div>
      {visibleJobs.length ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-slate-50 px-3 py-2.5">
          {technicianGroups.map((group) => (
            <span key={group.technician} style={group.color ? { borderColor: group.color, color: group.color } : undefined} className="inline-flex items-center gap-2 rounded-full border bg-white px-3 py-1.5 text-xs font-black text-primary">
              <span style={group.color ? { backgroundColor: group.color } : undefined} className="h-2.5 w-2.5 rounded-full bg-primary" />
              {group.technician} · {group.jobs.length} {group.jobs.length === 1 ? "job" : "jobs"}
            </span>
          ))}
          <span className="text-xs font-bold text-muted">Markers show time and technician.</span>
        </div>
      ) : <div className="border-b border-border bg-slate-50 p-4 text-sm font-bold text-muted">There are no scheduled jobs for this view, but ZIP checking is still available.</div>}
      <div ref={mapRef} className="h-[26rem] w-full bg-slate-100" aria-label="Dispatch jobs map" />
    </div>
  );
}
