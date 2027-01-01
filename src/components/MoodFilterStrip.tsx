"use client";

import { ArrowDownUp, ChevronDown, Compass, LayoutGrid, MapPin, SlidersHorizontal } from "lucide-react";
import { ARCHITECTURAL_MOODS } from "@/data/stays";
import { useRarestPreferences } from "./RarestPreferencesProvider";

export type SortOption = "curated" | "newest" | "tariff-asc" | "tariff-desc" | "elevation";

export function MoodFilterStrip({ states, tags, sort, onSort, count }: {
  states: string[];
  tags: string[];
  sort: SortOption; onSort: (sort: SortOption) => void; count: number;
}) {
  const { mood, requestMood, state, selectState, tag, setTag, view, requestView } = useRarestPreferences();
  return (
    <section className="mood-strip" aria-label="Browse stays">
      <div className="section-head">
        <h2>{view === "gallery" ? "The Collection" : "India Atlas"} <sup aria-live="polite">{count}</sup></h2>
        <div className="segmented" role="group" aria-label="Collection view">
          <button aria-pressed={view === "gallery"} onClick={() => requestView("gallery")}><LayoutGrid /> Gallery</button>
          <button aria-pressed={view === "atlas"} onClick={() => requestView("atlas")}><Compass /> Atlas</button>
        </div>
      </div>
      <div className="filter-strip">
        <div className="moods no-scrollbar" role="group" aria-label="Architectural moods">
          {ARCHITECTURAL_MOODS.map(m => (
            <button key={m.id} title={m.tagline} onClick={() => requestMood(m.id)}
              aria-pressed={mood === m.id}>{m.id === "all" ? "All stays" : m.label}</button>
          ))}
        </div>
        <div className="filters">
          <label>
            <MapPin />{state || "State"}<ChevronDown />
            <select value={state} onChange={e => selectState(e.target.value)} aria-label="Filter by state or territory">
              <option value="">All states and territories</option>
              {states.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label>
            <SlidersHorizontal />{tag || "Experience"}<ChevronDown />
            <select value={tag} onChange={e => setTag(e.target.value)} aria-label="Filter by experience">
              <option value="">All experiences</option>
              {tags.map(item => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <ArrowDownUp />{({ curated: "Sort", newest: "Newest", "tariff-asc": "Lowest rate", "tariff-desc": "Highest rate", elevation: "Elevation" })[sort]}<ChevronDown />
            <select value={sort} onChange={e => onSort(e.target.value as SortOption)} aria-label="Sort stays">
              <option value="curated">Curated order</option>
              <option value="newest">Newest additions</option>
              <option value="tariff-asc">Price, low to high</option>
              <option value="tariff-desc">Price, high to low</option>
              <option value="elevation">Highest elevation</option>
            </select>
          </label>
        </div>
      </div>
    </section>
  );
}
