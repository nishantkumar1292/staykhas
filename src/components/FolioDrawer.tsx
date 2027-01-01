"use client";

import { useState } from "react";
import Link from "next/link";
import { Box, Check, Copy, X } from "lucide-react";
import { getStayBySlug } from "@/data/stays";
import { USD_EXCHANGE_RATE } from "@/lib/pricing/contracts";
import { calculateRangeQuote, formatTariff } from "@/lib/pricing/engine";
import { plusDays, useRarestPreferences } from "./RarestPreferencesProvider";
import { Overlay } from "./Overlay";
import { StayPhoto } from "./StayPhoto";

const circuits = [
  { name: "Palaces of Rajasthan", detail: "Udaipur, Barwara and Alwar", slugs: ["taj-lake-palace", "six-senses-fort-barwara", "amanbagh"] },
  { name: "From forest to sea", detail: "Coorg, Kumarakom and Havelock", slugs: ["evolve-back-coorg", "kumarakom-lake-resort", "taj-exotica-andamans"] },
];

export function FolioDrawer() {
  const { setFolioOpen, folioSlugs, toggleFolio, setFolioSlugs, clearFolio, checkIn,
    nights, currency, getEffectiveQuote, open3DModal } = useRarestPreferences();
  const [compare, setCompare] = useState(false);
  const [selected, setSelected] = useState(folioSlugs.slice(0, 3));
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState("");
  const stays = folioSlugs.map(slug => getStayBySlug(slug)!);
  const choices = stays.filter(stay => selected.includes(stay.slug));
  const close = () => setFolioOpen(false);
  const money = (value: number) => formatTariff(value, currency);
  const itinerary = stays.map((stay, i) => {
    const start = plusDays(checkIn, i * nights);
    const end = plusDays(start, nights);
    const quote = i === 0 ? getEffectiveQuote(stay) : calculateRangeQuote(stay, start, end);
    return { stay, quote };
  });
  const closed = itinerary.some(({ quote }) => quote.demandLevel === "closed");
  const subtotal = itinerary.reduce((sum, { quote }) => sum +
    (currency === "INR" ? quote.totalInr : quote.totalUsd * USD_EXCHANGE_RATE), 0);
  const gst = itinerary.reduce((sum, { quote }) => sum +
    (currency === "INR" ? quote.estimatedTaxInr : quote.estimatedTaxUsd * USD_EXCHANGE_RATE), 0);
  const total = money(subtotal + gst);
  const duration = `${nights * stays.length} night${nights * stays.length === 1 ? "" : "s"}`;

  async function copy() {
    const text = [
      "StayKhas — My India itinerary",
      ...itinerary.map(({ stay, quote }, i) => [
        `${i + 1}. ${stay.name}, ${stay.region}`,
        `${quote.checkIn} → ${quote.checkOut}`,
        quote.closedNote || `${money(quote.nightlyInr)} per night, ${money(quote.totalInr)} before tax`,
        stay.arrivalRitual, stay.pricing.officialUrl,
      ].join("\n")),
      closed ? "Choose new dates to avoid seasonal closures." : `${duration} — estimated total including GST ${total}`,
    ].join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch { setManualCopy(text); }
  }

  const comparisons = [
    ["Average per night", ...choices.map(s => {
      const q = getEffectiveQuote(s);
      return q.closedNote ? "Seasonal closure" : money(q.nightlyInr);
    })],
    ["Location", ...choices.map(s => s.region)],
    ["Style", ...choices.map(s => s.architecturalStyle)],
    ["Room or suite", ...choices.map(({ signatureSuite: s }) => s.areaSqm ? `${s.name}, ${s.areaSqm} m²` : s.name)],
    ["Palette", ...choices.map(s => s.materials.map(m => m.name).join(", "))],
    ["Arrival", ...choices.map(s => s.arrivalRitual)],
    ["Best months", ...choices.map(s => s.bestMonths)],
    ["Elevation", ...choices.map(s => `${s.elevationMeters} m`)],
    ["Rooms", ...choices.map(s => s.roomCount ?? "—")],
  ];

  return (
    <Overlay label="Traveler’s Folio" className="folio" onClose={close}>
      <aside data-compare={compare}>
        <div className="section-head">
          <h2>Traveler’s Folio</h2>
          <button onClick={close} aria-label="Close Folio"><X /></button>
        </div>
        {!stays.length ? (
          <div className="folio-empty">
            <p>Bookmark a stay to plan your route, or start with one of these journeys.</p>
            {circuits.map(circuit => (
              <button key={circuit.name} onClick={() => { setFolioSlugs(circuit.slugs); setSelected(circuit.slugs); }}>
                <StayPhoto photo={getStayBySlug(circuit.slugs[0])!.photos[0]} decorative />
                <span>{circuit.name}<small>{circuit.detail}</small></span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="folio-tabs">
              <div className="segmented">
                <button aria-pressed={!compare} onClick={() => setCompare(false)}>Circuit</button>
                <button aria-pressed={compare} onClick={() => setCompare(true)}>Compare</button>
              </div>
              <button onClick={() => { setCompare(false); clearFolio(); setManualCopy(""); }}>Clear all</button>
            </div>
            <div className="folio-body">
              {compare ? (
                <>
                  <p>Compare up to three stays for the same dates, starting {checkIn}.</p>
                  {stays.length > 3 && <div className="compare-picks">
                    {stays.map(({ slug, name }) => (
                      <button key={slug} aria-pressed={selected.includes(slug)} onClick={() => {
                        if (selected.includes(slug)) {
                          if (selected.length > 1) setSelected(selected.filter(s => s !== slug));
                        } else setSelected([...selected.slice(-2), slug]);
                      }}>{name}</button>
                    ))}
                  </div>}
                  <div className="overflow-x-auto">
                    <table>
                      <thead><tr><th scope="col">Stay</th>{choices.map(s => (
                        <th scope="col" key={s.slug}><Link onClick={close} href={`/stay/${s.slug}`}>
                          <StayPhoto photo={s.photos[0]} decorative />{s.name}
                        </Link></th>
                      ))}</tr></thead>
                      <tbody>{comparisons.map(([criterion, ...cells]) => (
                        <tr key={criterion}><th scope="row">{criterion}</th>
                          {cells.map((cell, i) => <td key={choices[i].slug}>{cell}</td>)}
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                </>
              ) : (
                <>
                  <p>{nights} night{nights === 1 ? "" : "s"} per stay, starting {checkIn}. Rates follow each stop’s dates.</p>
                  {itinerary.map(({ stay, quote }) => (
                    <div className="stop" key={stay.slug}>
                      <StayPhoto photo={stay.photos[0]} decorative />
                      <div>
                        <small>{quote.checkIn} → {quote.checkOut}</small>
                        <h3><Link href={`/stay/${stay.slug}`} onClick={close}>{stay.name}</Link></h3>
                        <p>{quote.closedNote || money(quote.totalInr)}</p>
                        <button onClick={() => open3DModal(stay)}><Box /> {stay.model3d.photoOnly ? "3D views" : "Walk in 3D"}</button>
                      </div>
                      <button aria-label={`Remove ${stay.name} from Folio`} onClick={() => {
                        const remaining = folioSlugs.filter(s => s !== stay.slug);
                        const next = selected.filter(s => s !== stay.slug);
                        setSelected(remaining.length <= 3 || !next.length ? remaining.slice(0, 3) : next);
                        setManualCopy(""); setCopied(false); toggleFolio(stay.slug);
                      }}><X /></button>
                    </div>
                  ))}
                </>
              )}
            </div>
            {!compare && (
              <div className="budget">
                {closed ? <p>One or more stops are closed. Choose new dates to estimate the circuit.</p> : (
                  <dl>
                    <div><dt>Accommodation, {duration}</dt><dd>{money(subtotal)}</dd></div>
                    <div><dt>Estimated GST (18%)</dt><dd>{money(gst)}</dd></div>
                    <div><dt>Circuit estimate</dt><dd>{total}</dd></div>
                  </dl>
                )}
                {manualCopy && <textarea aria-label="Copy this itinerary manually" readOnly onFocus={e => e.target.select()} value={manualCopy} />}
                <button className="pill primary" onClick={copy}>
                  {copied ? <><Check /> Itinerary copied</> : <><Copy /> Copy Bespoke Itinerary</>}
                </button>
              </div>
            )}
          </>
        )}
      </aside>
    </Overlay>
  );
}
