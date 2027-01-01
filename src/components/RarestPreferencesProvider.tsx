"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { ArchitecturalMood, CurrencyCode, RateQuote, StayProperty } from "@/types/stay";
import { hasWalkthrough } from "@/lib/three/walkthroughs";
import type { StudioEntry } from "./three/types";
import type { DateRangeInput, RatesApiResponse } from "@/lib/pricing/contracts";
import { calculateRangeQuote, getDefaultDateRange, parseNights } from "@/lib/pricing/engine";
import { getStayBySlug } from "@/data/stays";
import { Overlay } from "./Overlay";

export type ThemeMode = "ivory" | "obsidian";
export type PriceDisplayMode = "nightly" | "total";
export type CollectionView = "gallery" | "atlas";
type OverlayName = "folio" | "concierge" | null;
type Studio = { stay: StayProperty; mode: StudioEntry };
type Verification = { selection: string; status: "loading" | "done" | "error" };

const FolioDrawer = dynamic(() => import("./FolioDrawer").then(m => m.FolioDrawer));
const ConciergeCommand = dynamic(() => import("./ConciergeCommand").then(m => m.ConciergeCommand));
const Stay3DStudio = dynamic(() => import("@/components/three/Stay3DStudio"), {
  ssr: false, loading: StudioLoader,
});

function StudioLoader() {
  const { close3DModal } = useRarestPreferences();
  return (
    <Overlay label="Opening 3D studio" onClose={close3DModal}>
      <div className="bg-[var(--bg-surface)] p-8 text-center">
        <p role="status" className="font-editorial text-3xl">Opening the 3D studio…</p>
        <button onClick={close3DModal} className="mt-4 underline">Cancel</button>
      </div>
    </Overlay>
  );
}

export function plusDays(iso: string, days: number) {
  return new Date(Date.parse(iso) + days * 86400000).toISOString().slice(0, 10);
}

function validDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && plusDays(day, 0) === day;
}

function read(key: string) {
  try { return localStorage.getItem("rareststays-" + key); } catch { return null; }
}

function readJSON(key: string) {
  try { return JSON.parse(read(key) || "null"); } catch { return null; }
}

function usePreferences(initialDay: string) {
  // Static HTML and the first client render share the same calendar day, even across midnight.
  const [today, setToday] = useState(initialDay);
  const [{ checkIn, checkOut }, setDates] = useState(() => getDefaultDateRange(new Date(initialDay)));
  const [theme, setTheme] = useState<ThemeMode>("ivory");
  const [currency, setCurrency] = useState<CurrencyCode>("INR");
  const [priceDisplayMode, setPriceDisplayMode] = useState<PriceDisplayMode>("nightly");
  const [folioSlugs, setFolioSlugs] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [overlay, setOverlay] = useState<OverlayName>(null);
  const [active3DModal, setStudio] = useState<Studio | null>(null);
  const open3DModal = useCallback((stay: StayProperty, mode: StudioEntry = hasWalkthrough(stay.slug) ? "estate" : "spatial") => {
    setOverlay(null);
    setStudio({ stay, mode });
  }, []);
  const [state, setState] = useState("");
  const [tag, setTag] = useState("");
  const [mood, setMood] = useState<ArchitecturalMood | "all">("all");
  const [view, requestView] = useState<CollectionView>("gallery");
  const [liveQuotes, setLiveQuotes] = useState<Record<string, RateQuote>>({});
  const [verification, setVerification] = useState<Verification>();
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    setToday(day);
    if (read("theme") === "obsidian") setTheme("obsidian");
    if (read("currency") === "USD") setCurrency("USD");
    if (read("display") === "total") setPriceDisplayMode("total");
    const saved = readJSON("folio");
    if (Array.isArray(saved)) setFolioSlugs([...new Set(saved.filter(slug => getStayBySlug(slug)))]);
    const dates: DateRangeInput | null = readJSON("dates");
    if (dates && validDay(dates.checkIn) && validDay(dates.checkOut) && dates.checkIn >= day
      && dates.checkOut > dates.checkIn && dates.checkOut <= plusDays(dates.checkIn, 30)) {
      setDates(dates);
    } else {
      setDates(getDefaultDateRange(now));
    }
    setReady(true);
    return () => request.current?.abort();
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("rareststays-theme", theme);
      localStorage.setItem("rareststays-currency", currency);
      localStorage.setItem("rareststays-display", priceDisplayMode);
      localStorage.setItem("rareststays-folio", JSON.stringify(folioSlugs));
      localStorage.setItem("rareststays-dates", JSON.stringify({ checkIn, checkOut }));
    } catch { /* Private browsing can disable storage. */ }
  }, [ready, theme, currency, priceDisplayMode, folioSlugs, checkIn, checkOut]);

  function setDateRange(start: string, end: string) {
    if (!validDay(start) || start < today) return;
    if (!validDay(end) || end <= start || end > plusDays(start, 30)) end = plusDays(start, parseNights(checkIn, checkOut));
    if (checkIn === start && checkOut === end) return;
    request.current?.abort();
    setDates({ checkIn: start, checkOut: end });
    setLiveQuotes({});
    setVerification(undefined);
  }

  async function verifyLiveRates(selection = "all") {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setVerification({ selection, status: "loading" });
    const timer = window.setTimeout(() => controller.abort("timeout"), 10000);
    try {
      const params = new URLSearchParams({ slugs: selection, checkIn, checkOut, live: "1" });
      const response = await fetch(`/api/rates?${params}`, { signal: controller.signal });
      if (!response.ok) throw new Error("Rates unavailable");
      const { quotes }: RatesApiResponse = await response.json();
      if (controller.signal.aborted) return;
      setLiveQuotes(prev => ({ ...prev, ...quotes }));
      setVerification({ selection, status: "done" });
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === "timeout") {
        setVerification({ selection, status: "error" });
      }
    } finally {
      window.clearTimeout(timer);
    }
  }

  const getEffectiveQuote = useCallback((stay: StayProperty, multiplier = 1): RateQuote => {
    const estimate = calculateRangeQuote(stay, checkIn, checkOut, multiplier);
    const live = liveQuotes[stay.slug];
    if (live?.source !== "live-web" || live.checkIn !== checkIn || live.checkOut !== checkOut
      || estimate.demandLevel === "closed") return estimate;
    if (multiplier === 1) return live;
    // Preserve per-night seasonal and weekend adjustments for higher room categories.
    const base = calculateRangeQuote(stay, checkIn, checkOut);
    const scaled = calculateRangeQuote(stay, checkIn, checkOut, multiplier * live.totalInr / base.totalInr);
    return { ...scaled, source: live.source, sourceName: live.sourceName, fetchedAt: live.fetchedAt };
  }, [checkIn, checkOut, liveQuotes]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (active3DModal || document.fullscreenElement || event.defaultPrevented || event.isComposing) return;
      if (!overlay && document.querySelector("dialog[open], .rs-studio[data-expanded=true]")) return;
      const typing = (event.target as HTMLElement)?.closest?.("input, textarea, select, [contenteditable]");
      if (((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")
        || (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey)) {
        event.preventDefault();
        setOverlay(overlay === "concierge" ? null : "concierge");
      }
      if (event.key === "Escape" && overlay) setOverlay(null);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [active3DModal, overlay]);

  return {
    theme, toggleTheme: () => setTheme(theme === "ivory" ? "obsidian" : "ivory"),
    currency, setCurrency, toggleCurrency: () => setCurrency(currency === "INR" ? "USD" : "INR"),
    today, checkIn, checkOut, nights: parseNights(checkIn, checkOut), setDateRange, priceDisplayMode, setPriceDisplayMode,
    folioSlugs, setFolioSlugs, isInFolio: (slug: string) => folioSlugs.includes(slug),
    toggleFolio: (slug: string) => setFolioSlugs(prev => prev.includes(slug) ? prev.filter(s => s !== slug) : [...prev, slug]),
    clearFolio: () => setFolioSlugs([]),
    overlay, setFolioOpen: (open: boolean) => setOverlay(open ? "folio" : null),
    setConciergeOpen: (open: boolean) => setOverlay(open ? "concierge" : null),
    active3DModal, open3DModal,
    close3DModal: () => setStudio(null),
    liveQuotes, verification, getEffectiveQuote, verifyLiveRates,
    mood, requestMood: (next: ArchitecturalMood | "all") => { setState(""); setTag(""); setMood(next); },
    state, selectState: (name: string) => { setTag(""); setState(name); }, tag, setTag, view, requestView,
  };
}

const Preferences = createContext<ReturnType<typeof usePreferences> | null>(null);

export function RarestPreferencesProvider({ initialDay, children }: { initialDay: string; children: React.ReactNode }) {
  const value = usePreferences(initialDay);
  const { active3DModal, overlay, close3DModal } = value;
  return (
    <Preferences.Provider value={value}>
      {children}
      {overlay === "folio" && <FolioDrawer />}
      {overlay === "concierge" && <ConciergeCommand />}
      {active3DModal && (
        <Stay3DStudio stay={active3DModal.stay} initialMode={active3DModal.mode} variant="modal" onClose={close3DModal} />
      )}
    </Preferences.Provider>
  );
}

export function useRarestPreferences() {
  const value = useContext(Preferences);
  if (!value) throw new Error("Missing RarestPreferencesProvider");
  return value;
}
