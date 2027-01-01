"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Box, Focus, Globe2 } from "lucide-react";
import type { RateQuote, StayProperty } from "@/types/stay";
import { STAYS } from "@/data/stays";
import { useRarestPreferences } from "./RarestPreferencesProvider";
import { SaveStay, StayPrice } from "./StayGalleryCard";
import { StayPhoto } from "./StayPhoto";
import { islands, mainland } from "./indiaOutline";

function project({ state, coordinates: { lat, lng } }: StayProperty) {
  const [x, y] = state === "Andaman & Nicobar Islands"
    ? [552 + (lng - 91.5) * 32, 470 + (14 - lat) * 35]
    : [(lng - 66) * 22, (38 - lat) * 24];
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function groupPins(stays: StayProperty[], spacing: number) {
  const pins: { x: number; y: number; stays: StayProperty[] }[] = [];
  for (const stay of stays) {
    const [x, y] = project(stay);
    const pin = pins.find(p => Math.hypot(x - p.x, y - p.y) < spacing);
    if (pin) pin.stays.push(stay);
    else pins.push({ x, y, stays: [stay] });
  }
  return pins;
}

const scales = {
  india: { title: "India", viewBox: "-32 -20 757 806", icon: Globe2 },
  north: { title: "Rajasthan & Agra", viewBox: "5 107 375 375", icon: Focus },
  south: { title: "South & Coast", viewBox: "69 424 327 329", icon: Focus },
};

export function SanctuaryAtlas({ stays, quotesBySlug }: { stays: StayProperty[]; quotesBySlug: Record<string, RateQuote> }) {
  const { open3DModal, folioSlugs } = useRarestPreferences();
  const preview = useRef<HTMLDivElement>(null);
  const selectedRow = useRef<HTMLButtonElement>(null);
  const [slug, setSlug] = useState(stays[0].slug);
  const [focus, setFocus] = useState<string>();
  const [scale, setScale] = useState<keyof typeof scales>("india");
  const groups = {
    india: stays,
    north: stays.filter(stay => stay.state === "Rajasthan" || stay.region.startsWith("Agra,")),
    south: stays.filter(stay => ["Goa", "Karnataka", "Kerala", "Telangana", "Tamil Nadu", "Puducherry"].includes(stay.state)),
  };
  const current = groups[scale].length ? scale : "india";
  const zoomed = current !== "india";
  const visible = groups[current];
  const radius = zoomed ? 9 : 18;
  const pins = groupPins(visible, radius * 2.25);
  const focused = pins.find(pin => pin.stays[0].slug === focus);
  const directory = focused?.stays ?? visible;
  const active = directory.find(s => s.slug === slug) ?? directory[0];
  const route = folioSlugs.flatMap(id => stays.filter(s => s.slug === id)).map(s => project(s).join(","));

  useEffect(() => {
    const row = selectedRow.current;
    const list = row?.parentElement;
    if (!row || !list) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    }
  }, [active, stays, focus, current]);

  function select(stay: StayProperty, reveal = false) {
    setSlug(stay.slug);
    if (reveal && matchMedia("(max-width: 940px)").matches) {
      preview.current?.scrollIntoView({ block: "nearest" });
    }
  }

  return (
    <section className="atlas" aria-label="Interactive India Atlas">
      <div className="atlas-map">
        <div className="segmented" role="group" aria-label="Map scale">
          {(["india", "north", "south"] as const).map(key => {
            const { title, icon: Icon } = scales[key];
            const group = groups[key];
            return group.length > 0 && <button key={key} aria-pressed={current === key} onClick={() => {
              setFocus(undefined);
              setSlug(group.includes(active) ? active.slug : group[0].slug);
              setScale(key);
            }}><Icon /> {title}</button>;
          })}
        </div>
        <svg className={zoomed ? "zoomed" : ""} role="group" aria-label="Select a stay on the map"
          viewBox={scales[current].viewBox}>
          <defs>
            <pattern id="graticule" width="110" height="120" patternUnits="userSpaceOnUse" x="88" y="72">
              <path d="M0 120V0H110" stroke="var(--map-grid)" strokeWidth="2" fill="none" strokeDasharray="3 4" />
            </pattern>
          </defs>
          <path d={mainland} fill="var(--map-land)" stroke="var(--map-stroke)" strokeLinejoin="round" />
          <rect x="-32" y="-20" width="757" height="806" fill="url(#graticule)" />
          {!zoomed && (
            <>
              <g className="sea">
                <text x="22" y="508">Arabian Sea</text>
                <text x="441" y="454">Bay of Bengal</text>
              </g>
              <rect x="550" y="463" width="112" height="275" fill="var(--bg-surface)" stroke="var(--map-stroke)" strokeDasharray="4 4" />
              <path d={islands} fill="var(--map-land)" stroke="var(--gold)" />
              <text x="606" y="765" textAnchor="middle" fontSize="16" fill="var(--ink-muted)">Andaman &amp; Nicobar</text>
              <g transform="translate(614,105)" stroke="var(--gold)" fill="none">
                <circle r="31" strokeDasharray="2 3" />
                <path d="M0-40L5-5 33 0 5 5 0 40-5 5-33 0-5-5Z" /><path d="M0-40L5-5 0 0Z" fill="var(--gold)" />
                <text y="-48" textAnchor="middle" fill="var(--gold)" stroke="none" fontSize="17">N</text>
              </g>
            </>
          )}
          {route.length > 1 && <polyline points={route.join(" ")} stroke="var(--gold-hover)" strokeDasharray="5 5" strokeWidth="1.5" fill="none" />}
          {pins.map(({ x, y, stays: nearby }) => {
            const first = nearby[0];
            const selected = nearby.includes(active);
            const multiple = nearby.length > 1;
            const label = multiple ? `${nearby.length} stays near ${first.region}` : first.name;
            function choose() {
              setFocus(multiple ? first.slug : undefined);
              select(first, true);
            }
            return (
              <g key={first.slug} role="button" tabIndex={0} aria-label={label} aria-pressed={selected}
                className="map-pin" onClick={choose}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } }}>
                <title>{label}</title>
                <circle cx={x} cy={y} r={radius} fill="transparent" />
                {selected && <circle cx={x} cy={y} r={radius + 2} fill="none" stroke="var(--gold)" strokeWidth="2" className="animate-atlas-pulse" />}
                <circle cx={x} cy={y} r={multiple ? radius - 1 : radius * 0.46}
                  fill={selected ? "var(--ink-primary)" : "var(--gold-hover)"} stroke="var(--bg-surface)" strokeWidth={zoomed ? 1 : 2} />
                {multiple && <text x={x} y={y} dominantBaseline="central" textAnchor="middle"
                  fontWeight="650" fontSize={radius}>{nearby.length}</text>}
              </g>
            );
          })}
        </svg>
        {pins.some(pin => pin.stays.length > 1) && <p className="fine-print">Select a numbered pin to see nearby stays.</p>}
      </div>
      <div className="atlas-detail">
        <div ref={preview}>
          <div className="card-scene">
            <Link href={`/stay/${active.slug}`}><StayPhoto photo={active.photos[0]} priority /></Link>
            <SaveStay stay={active} />
            <button className="pill tour" onClick={() => open3DModal(active)}><Box /> {active.model3d.photoOnly ? "3D views" : "Walk in 3D"}</button>
          </div>
          <div className="atlas-caption">
            <p className="location">{active.region}</p>
            <h3><Link href={`/stay/${active.slug}`}>{active.name} <ArrowUpRight /></Link></h3>
            <StayPrice quote={quotesBySlug[active.slug]} />
            <p>{active.subtitle}</p>
          </div>
        </div>
        {focused && <button className="atlas-reset" onClick={() => setFocus(undefined)}>← All {visible.length} stays in this view</button>}
        <div className="atlas-directory" aria-label="Stay directory">
          {directory.map(stay => (
            <button key={stay.slug} ref={active === stay ? selectedRow : null} aria-pressed={active === stay} onClick={() => select(stay, true)}>
              <span>{String(STAYS.indexOf(stay) + 1).padStart(2, "0")}</span>{stay.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
