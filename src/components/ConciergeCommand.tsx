"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, Gamepad2, Search, X } from "lucide-react";
import { ARCHITECTURAL_MOODS, STAYS } from "@/data/stays";
import { formatTariff, getDatePresets } from "@/lib/pricing/engine";
import type { StayProperty } from "@/types/stay";
import { useRarestPreferences } from "./RarestPreferencesProvider";
import { Overlay } from "./Overlay";
import { StayPhoto } from "./StayPhoto";

type Command = {
  title: string;
  detail: string;
  keywords?: string;
  stay?: StayProperty;
  run: () => void;
};

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function ConciergeCommand() {
  const router = useRouter();
  const { setConciergeOpen, setDateRange, today, getEffectiveQuote, open3DModal, requestMood, requestView,
    theme, toggleTheme, currency, toggleCurrency, setFolioOpen } = useRarestPreferences();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const selected = useRef<HTMLDivElement>(null);
  const close = () => setConciergeOpen(false);
  const terms = normalize(query).trim().split(/\s+/);
  const play = terms.includes("play");
  const mode = play ? "explore" : "spatial";
  const tour = play || terms.includes("3d") || terms.includes("tour");
  const commands: Command[] = [
    ...STAYS.map(stay => ({
      title: stay.name, detail: stay.region, stay,
      keywords: [stay.model3d.photoOnly ? "3d tour illustrations" : "3d tour walk play", stay.state, stay.moodLabel, stay.architecturalStyle, stay.signatureSuite.name,
        stay.signatureHighlight, ...stay.experienceTags, ...stay.materials.map(m => m.name)].join(" "),
      run: () => tour ? open3DModal(stay, mode) : router.push(`/stay/${stay.slug}`),
    })),
    ...ARCHITECTURAL_MOODS.map(mood => ({
      title: mood.label, detail: mood.tagline, keywords: "mood gallery collection",
      run: () => { requestMood(mood.id); requestView("gallery"); router.push("/#results"); },
    })),
    ...getDatePresets(new Date(today)).map(preset => ({
      title: preset.label, detail: preset.subtitle, keywords: "season dates",
      run: () => setDateRange(preset.checkIn, preset.checkOut),
    })),
    { title: "India Atlas", detail: "See all stays on the map", run: () => {
      requestMood("all"); requestView("atlas"); router.push("/#results");
    } },
    { title: "Traveler’s Folio", detail: "Compare stays and plan your circuit", run: () => setFolioOpen(true) },
    { title: theme === "ivory" ? "Candlelit Obsidian" : "Daylight Ivory", detail: "Change theme", run: toggleTheme },
    { title: currency === "INR" ? "US dollars" : "Indian rupees", detail: "Change currency", keywords: "INR USD", run: toggleCurrency },
  ];
  const exact = normalize(query).trim();
  const items = commands.filter(c => {
    if (play && c.stay?.model3d.photoOnly) return false;
    const text = normalize([c.title, c.detail, c.keywords].join(" "));
    return terms.every(term => text.includes(term));
  }).sort((a, b) => Number(normalize(b.title) === exact) - Number(normalize(a.title) === exact));
  function execute(item: Command) { close(); item.run(); }
  useEffect(() => { selected.current?.scrollIntoView({ block: "nearest", behavior: "instant" }); }, [index, query]);

  return (
    <Overlay label="Concierge" onClose={close} className="concierge">
      <div>
        <div className="search-header">
          <Search />
          <input type="search" aria-label="Search stays and actions" placeholder="Search StayKhas or try “play 3D”"
            value={query} aria-controls="commands" aria-activedescendant={items.length ? `command-${index}` : undefined}
            role="combobox" aria-expanded="true" autoComplete="off"
            onChange={e => { setIndex(0); setQuery(e.target.value); }}
            onKeyDown={e => {
              if (!items.length || e.nativeEvent.isComposing) return;
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((index + items.length + (e.key === "ArrowDown" ? 1 : -1)) % items.length);
              } else if (e.key === "Enter") { e.preventDefault(); execute(items[index]); }
            }} />
          <button onClick={close} aria-label="Close Concierge"><X /></button>
        </div>
        <div className="command-list" role="listbox" id="commands" aria-label="Results">
          {items.map((item, i) => {
            const stay = item.stay;
            const quote = stay && getEffectiveQuote(stay);
            return (
              <div key={item.title} role="option" id={`command-${i}`} aria-selected={index === i}
                ref={index === i ? selected : undefined} onMouseMove={() => setIndex(i)}>
                <button onClick={() => execute(item)}>
                  {stay && <StayPhoto photo={stay.photos[0]} decorative />}
                  <span>{item.title}<small>{item.detail}</small></span>
                  {quote && <small>{quote.closedNote ? "Closed" : formatTariff(quote.nightlyInr, currency) + " / night"}</small>}
                </button>
                {stay && <button className="open-tour" aria-label={`${play ? "Play" : stay.model3d.photoOnly ? "View" : "Walk in"} 3D at ${stay.name}`}
                  onClick={() => open3DModal(stay, mode)}>{play ? <Gamepad2 /> : <Box />} 3D</button>}
              </div>
            );
          })}
          {!items.length && <p className="p-8 text-center">No matches. Try Kashmir, sandstone or monsoon.</p>}
        </div>
        <p className="key-guide">↑ ↓ Navigate &nbsp; &nbsp; Enter to open &nbsp; &nbsp; Esc to close</p>
      </div>
    </Overlay>
  );
}
