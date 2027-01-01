"use client";

import { ArrowUp } from "lucide-react";
import { CurrencySwitch } from "./AtelierDateBar";
import { Wordmark } from "./Masthead";
import { useRarestPreferences } from "./RarestPreferencesProvider";

export function ColophonFooter() {
  const { theme, toggleTheme } = useRarestPreferences();
  return (
    <footer className="colophon">
      <div className="frame">
        <Wordmark />
        <p>Rates are seasonal estimates for two guests. Web checks adjust estimates using public prices. Confirm dates, taxes and availability directly with each property.</p>
        <CurrencySwitch />
        <button onClick={toggleTheme}>{theme === "ivory" ? "Candlelit Obsidian" : "Daylight Ivory"}</button>
        <a href="#main" aria-label="Back to top"><ArrowUp size={20} /></a>
      </div>
    </footer>
  );
}
