"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bookmark, Compass, LayoutGrid, Moon, Search, Sun } from "lucide-react";
import { useRarestPreferences } from "./RarestPreferencesProvider";

export function Wordmark() {
  return (
    <Link className="wordmark" href="/" aria-label="StayKhas home">
      <svg viewBox="0 0 44 44" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
        <path d="M3 38h38M6 35V21C6 11 19 9 22 3c3 6 16 8 16 18v14M10 35V22c0-7 8-9 12-14 4 5 12 7 12 14v13" />
        <path d="M14 35v-9c0-5 4-8 8-12 4 4 8 7 8 12v9M18 35v-7c0-3 2-5 4-7 2 2 4 4 4 7v7M1 34h42" />
      </svg>
      <span>STAYKHAS</span>
    </Link>
  );
}

export function Masthead({ dossier = false }: { dossier?: boolean }) {
  const { view, requestView, theme, toggleTheme, folioSlugs, setFolioOpen, setConciergeOpen } = useRarestPreferences();
  const sentinel = useRef<HTMLDivElement>(null);
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSolid(!entry.isIntersecting));
    observer.observe(sentinel.current!);
    return () => observer.disconnect();
  }, []);
  const nextTheme = theme === "ivory" ? "Candlelit Obsidian" : "Daylight Ivory";
  return (
    <>
      <div ref={sentinel} className="absolute top-0 h-16 w-px" />
      <header className="masthead" data-solid={solid}>
        <div className="frame">
          <Wordmark />
          <nav aria-label="Main navigation">
            <Link href="/#collection" onClick={() => requestView("gallery")}>
              {dossier && <ArrowLeft size={16} />}
              The Collection
            </Link>
            <Link href="/#results" onClick={() => requestView("atlas")}>India Atlas</Link>
          </nav>
          <div className="mast-actions">
            <Link className="mobile-nav" href={!dossier && view === "gallery" ? "/#results" : "/#collection"} onClick={() => requestView(!dossier && view === "gallery" ? "atlas" : "gallery")}
              aria-label={!dossier && view === "gallery" ? "India Atlas" : "The Collection"}>
              {dossier ? <ArrowLeft /> : view === "gallery" ? <Compass /> : <LayoutGrid />}
            </Link>
            <button onClick={() => setConciergeOpen(true)} aria-label="Search with Concierge" aria-keyshortcuts="Meta+k Control+k /">
              <Search /><span>Concierge</span><kbd>⌘ K</kbd>
            </button>
            <button onClick={toggleTheme} title={nextTheme} aria-label={`Switch to ${nextTheme}`}>
              {theme === "ivory" ? <Moon /> : <Sun />}
            </button>
            <button className="folio-trigger" onClick={() => setFolioOpen(true)} aria-label={`Open Traveler’s Folio, ${folioSlugs.length} saved`}>
              <Bookmark fill={folioSlugs.length ? "currentColor" : "none"} />
              <span>Folio</span><small>{folioSlugs.length}</small>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
