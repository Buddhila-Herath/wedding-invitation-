"use client";

/* eslint-disable @next/next/no-img-element -- map tiles are small remote images */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { MapPin, Minus, Plus, Search } from "lucide-react";
import { isGoogleMapsUrl, pointFromText, toPoint, type Point } from "@/lib/wedding/location";
import { request } from "@/lib/api-client";

const TILE = 256;
const HEIGHT = 320;
const control = "w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal";

/** Web Mercator, as used by OpenStreetMap tiles. */
function project({ lat, lng }: Point, zoom: number) {
  const size = TILE * 2 ** zoom;
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
}

function unproject(x: number, y: number, zoom: number): Point {
  const size = TILE * 2 ** zoom;
  const lng = ((((x / size) * 360) % 360) + 360) % 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

type Result = { display_name: string; lat: string; lon: string };

type Props = {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  mapsLink: string;
  onChange: (latitude: number | null, longitude: number | null) => void;
};

export default function LocationPicker({ latitude, longitude, mapsLink, onChange }: Props) {
  const point = toPoint(latitude, longitude);
  // With no location yet, show the whole world rather than assuming a country.
  const [view, setView] = useState({ center: point ?? { lat: 20, lng: 0 }, zoom: point ? 15 : 2 });
  const [width, setWidth] = useState(600);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [message, setMessage] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; start: { x: number; y: number } } | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  function choose(next: Point, zoom = Math.max(view.zoom, 15)) {
    onChange(next.lat, next.lng);
    setView({ center: next, zoom });
  }

  // A pasted Google Maps link is enough on its own: when no pin is set yet, take the pin from the link.
  // Full links carry coordinates; short maps.app.goo.gl links are opened by the server to find the place.
  const hasPin = toPoint(latitude, longitude) !== null;
  const latest = useRef({ choose, hasPin });
  useEffect(() => { latest.current = { choose, hasPin }; });
  useEffect(() => {
    const link = mapsLink.trim();
    if (!link || hasPin || !isGoogleMapsUrl(link)) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const direct = pointFromText(link);
      if (direct) {
        latest.current.choose(direct, 16);
        setMessage("Pin placed from your Google Maps link.");
        return;
      }
      try {
        const found = await request<{ point: Point | null; place: string | null }>("/api/maps/resolve", { method: "POST", body: JSON.stringify({ url: link }) });
        if (cancelled || latest.current.hasPin) return;
        if (found.point) {
          latest.current.choose(found.point, 16);
          setMessage("Pin placed from your Google Maps link.");
        } else if (found.place) {
          setMessage(`Your link points to “${found.place}”. The invitation map will show it; click the map if you want an exact pin.`);
        } else {
          setMessage("Could not find a place in that link. Click the map or type the coordinates instead.");
        }
      } catch (error) {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Could not read that link.");
      }
    }, 700);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [mapsLink, hasPin]);

  // Suggestions appear as you type (OpenStreetMap-based Photon, which allows this). The Search button asks Nominatim.
  useEffect(() => {
    const text = query.trim();
    if (text.length < 3 || pointFromText(text)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setMessage("Searching...");
      try {
        const response = await fetch(`https://photon.komoot.io/api/?limit=6&q=${encodeURIComponent(text)}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const body = await response.json() as { features?: { geometry?: { coordinates?: number[] }; properties?: Record<string, string | undefined> }[] };
        const found: Result[] = [];
        for (const feature of body.features ?? []) {
          const [lon, lat] = feature.geometry?.coordinates ?? [];
          const p = feature.properties ?? {};
          const name = [p.name, p.street, p.district, p.city, p.state, p.country].filter((part, at, all) => part && all.indexOf(part) === at).join(", ");
          if (Number.isFinite(lat) && Number.isFinite(lon) && name) found.push({ display_name: name, lat: String(lat), lon: String(lon) });
        }
        setResults(found);
        setMessage(found.length ? "" : "No places found. Try a town name, or click the map.");
      } catch {
        if (!controller.signal.aborted) setMessage("Search is unavailable right now. Click the map or type the coordinates.");
      }
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  async function search() {
    if (!query.trim()) return;
    const pasted = pointFromText(query);
    if (pasted) return choose(pasted);
    setMessage("Searching...");
    setResults([]);
    try {
      // One request per button press, as OpenStreetMap's free search requires.
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(query)}`);
      if (!response.ok) throw new Error();
      const found = await response.json() as Result[];
      setResults(found);
      setMessage(found.length ? "" : "No places found. Try a town name, or click the map.");
    } catch {
      setMessage("Search is unavailable right now. Click the map or type the coordinates.");
    }
  }

  const center = project(view.center, view.zoom);
  const left = center.x - width / 2;
  const top = center.y - HEIGHT / 2;
  const count = 2 ** view.zoom;
  const tiles: { key: string; src: string; x: number; y: number }[] = [];
  for (let x = Math.floor(left / TILE); x <= Math.floor((left + width) / TILE); x += 1) {
    for (let y = Math.floor(top / TILE); y <= Math.floor((top + HEIGHT) / TILE); y += 1) {
      if (y < 0 || y >= count) continue;
      tiles.push({ key: `${view.zoom}/${x}/${y}`, src: `https://tile.openstreetmap.org/${view.zoom}/${((x % count) + count) % count}/${y}.png`, x: x * TILE - left, y: y * TILE - top });
    }
  }
  const marker = point && project(point, view.zoom);

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, moved: false, start: center };
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) current.moved = true;
    if (current.moved) setView({ ...view, center: unproject(current.start.x - dx, current.start.y - dy, view.zoom) });
  }
  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    drag.current = null;
    if (!current || current.moved) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const next = unproject(left + event.clientX - rect.left, top + event.clientY - rect.top, view.zoom);
    onChange(next.lat, next.lng);
  }

  function typeCoordinate(which: "lat" | "lng", text: string) {
    const value = text === "" ? null : Number(text);
    const lat = which === "lat" ? value : latitude ?? null;
    const lng = which === "lng" ? value : longitude ?? null;
    onChange(lat, lng);
    const next = toPoint(lat, lng);
    if (next) setView({ center: next, zoom: Math.max(view.zoom, 15) });
  }

  const linkPoint = pointFromText(mapsLink);

  return (
    <fieldset className="rounded-2xl border border-[#EEE9E0] bg-[#FCFBF8] p-4 text-sm">
      <legend className="px-1 font-serif text-xl">Venue location on the map</legend>
      <p className="mb-3 text-xs text-[#81796C]">Set the venue in any ONE way: paste a Google Maps link above (the pin is placed for you), search or click the map, or type the coordinates. The Directions button uses the Google Maps link if you filled one in, otherwise this pin.</p>

      <div className="flex gap-2">
        <input
          aria-label="Search for a place"
          className={control}
          onChange={(event) => { setQuery(event.target.value); if (event.target.value.trim().length < 3) { setResults([]); setMessage(""); } }}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void search(); } }}
          placeholder="Search a hotel, hall or town"
          value={query}
        />
        <button className="inline-flex items-center gap-1 rounded-xl bg-[#302B22] px-4 text-white" onClick={() => void search()} type="button">
          <Search size={15} aria-hidden="true" /> Search
        </button>
      </div>
      {message && <p className="mt-2 text-xs text-[#81796C]" role="status">{message}</p>}
      {results.length > 0 && (
        <ul className="mt-2 divide-y divide-[#EEE9E0] rounded-xl border border-[#E6E0D4] bg-white">
          {results.map((result) => (
            <li key={`${result.lat},${result.lon}`}>
              <button
                className="block w-full px-4 py-2 text-left hover:bg-[#F7F4EE]"
                onClick={() => { choose({ lat: Number(Number(result.lat).toFixed(6)), lng: Number(Number(result.lon).toFixed(6)) }, 16); setResults([]); }}
                type="button"
              >
                {result.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative mt-3 overflow-hidden rounded-xl border border-[#E6E0D4] bg-[#EDEAE3]">
        <div
          aria-label="Map. Click to place the venue marker, drag to move."
          className="relative cursor-crosshair touch-none select-none"
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          ref={box}
          role="application"
          style={{ height: HEIGHT }}
        >
          {tiles.map((tile) => (
            <img alt="" className="pointer-events-none absolute max-w-none" draggable={false} height={TILE} key={tile.key} src={tile.src} style={{ left: tile.x, top: tile.y }} width={TILE} />
          ))}
          {marker && (
            <MapPin aria-hidden="true" className="pointer-events-none absolute -translate-x-1/2 -translate-y-full fill-red-600 text-white drop-shadow" size={36} style={{ left: marker.x - left, top: marker.y - top }} />
          )}
        </div>
        <div className="absolute right-2 top-2 flex flex-col gap-1">
          <button aria-label="Zoom in" className="rounded-lg border bg-white p-2 shadow" onClick={() => setView({ ...view, zoom: Math.min(19, view.zoom + 1) })} type="button"><Plus size={16} /></button>
          <button aria-label="Zoom out" className="rounded-lg border bg-white p-2 shadow" onClick={() => setView({ ...view, zoom: Math.max(2, view.zoom - 1) })} type="button"><Minus size={16} /></button>
        </div>
        <a className="absolute bottom-0 right-0 bg-white/90 px-2 text-[11px]" href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">© OpenStreetMap contributors</a>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="font-medium">
          Latitude
          <input className={`mt-1 ${control}`} max={90} min={-90} onChange={(event) => typeCoordinate("lat", event.target.value)} step="any" type="number" value={latitude ?? ""} />
        </label>
        <label className="font-medium">
          Longitude
          <input className={`mt-1 ${control}`} max={180} min={-180} onChange={(event) => typeCoordinate("lng", event.target.value)} step="any" type="number" value={longitude ?? ""} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs">
        {linkPoint && <button className="underline" onClick={() => choose(linkPoint)} type="button">Use the location in the Google Maps link</button>}
        {(latitude != null || longitude != null) && <button className="underline" onClick={() => onChange(null, null)} type="button">Remove map location</button>}
      </div>
    </fieldset>
  );
}
