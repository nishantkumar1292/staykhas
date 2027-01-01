"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowDown, ArrowUpRight, Box, ChevronLeft, ChevronRight, Gamepad2, Images, MapPin, Waves, X } from "lucide-react";
import { hasWalkthrough, maheStay, palaceStay } from "@/lib/three/walkthroughs";
import { getStayBySlug, STAYS } from "@/data/stays";
import type { StayProperty } from "@/types/stay";
import { soundscapeEngine, SOUNDSCAPE_LABELS } from "@/lib/audio/soundscape";
import { formatTariff } from "@/lib/pricing/engine";
import { USD_EXCHANGE_RATE } from "@/lib/pricing/contracts";
import { CurrencySwitch, SeasonPicker, StayDates, VerifyRates } from "./AtelierDateBar";
import { ColophonFooter } from "./ColophonFooter";
import { Masthead } from "./Masthead";
import { Overlay } from "./Overlay";
import { useRarestPreferences } from "./RarestPreferencesProvider";
import { SaveStay, StayGalleryCard } from "./StayGalleryCard";
import { StayPhoto } from "./StayPhoto";

const Stay3DStudio = dynamic(() => import("@/components/three/Stay3DStudio"), {
  ssr: false,
  loading: () => <div className="studio-placeholder" role="status">Opening the 3D studio…</div>,
});

function Atmosphere({ stay }: { stay: StayProperty }) {
  const [playing, setPlaying] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const label = SOUNDSCAPE_LABELS[stay.soundscape];
  useEffect(() => {
    const unsubscribe = soundscapeEngine.subscribe(state => setPlaying(state.isPlaying && state.biome === stay.soundscape));
    return () => { unsubscribe(); soundscapeEngine.stop(); };
  }, [stay.soundscape]);
  return (
    <button className="sound" aria-pressed={playing} disabled={unsupported} title={label.detail}
      onClick={() => {
        try {
          soundscapeEngine.toggle(stay.soundscape);
          if (!playing && !soundscapeEngine.getState().isPlaying) setUnsupported(true);
        } catch { setUnsupported(true); }
      }}>
      <span className="wave" aria-hidden><i /><i /><i /><i /><i /></span>
      {unsupported ? "Audio unavailable" : `${playing ? "Pause" : "Play"} ${label.title}`}
    </button>
  );
}

function PhotoEssay({ stay }: { stay: StayProperty }) {
  const { open3DModal } = useRarestPreferences();
  const { photos } = stay;
  const [index, setIndex] = useState(0);
  const atPool = hasWalkthrough(stay.slug) && index === (stay.slug === maheStay ? 0 : 1);
  const entry = atPool ? "pool" : hasWalkthrough(stay.slug) && index === 2 ? "suite-walk" : "explore";
  const [open, setOpen] = useState(false);
  const advance = (step: number) => setIndex(i => (i + step + photos.length) % photos.length);
  return (
    <section className="photo-essay" aria-label="Illustrations">
      <button className="photo-canvas" onClick={() => setOpen(true)} aria-label="Open illustration full screen">
        <StayPhoto photo={photos[index]} priority />
      </button>
      <div className="frame photo-caption">
        <div>
          <p className="location"><MapPin size={15} /> {stay.region}</p>
          <h1>{stay.name}</h1>
          <p className="subtitle">{stay.model3d.photoOnly ? stay.arrivalRitual : stay.subtitle}</p>
          <div className="photo-actions">
            <a href="#studio" className="pill step-inside"><Box /> {stay.model3d.photoOnly ? "3D views" : "Walk in 3D"}</a>
            {!stay.model3d.photoOnly && <button className="pill outline-light" onClick={() => open3DModal(stay, entry)}>
              {atPool ? <><Waves /> Pool walk</> : <><Gamepad2 /> Play 3D</>}
            </button>}
            <a href="#tariff" className="pill outline-light"><span>Dates &amp; </span>rates <ArrowDown /></a>
            <SaveStay stay={stay} />
          </div>
        </div>
        <div className="photo-strip">
          {photos.map((photo, i) => (
            <button key={photo.url} aria-pressed={index === i} aria-label={`Show ${photo.category} illustration`} onClick={() => setIndex(i)}>
              <StayPhoto photo={photo} decorative />
            </button>
          ))}
          <button onClick={() => setOpen(true)} aria-label="Open gallery"><Images /></button>
        </div>
      </div>
      {open && (
        <Overlay label={`${stay.name} illustration gallery`} onClose={() => setOpen(false)} className="lightbox">
          <div onKeyDown={event => {
            if (event.key === "ArrowLeft") advance(-1);
            if (event.key === "ArrowRight") advance(1);
          }}>
            <button className="close" aria-label="Close gallery" onClick={() => setOpen(false)}><X /></button>
            <StayPhoto photo={photos[index]} priority />
            <div>
              <button aria-label="Previous illustration" onClick={() => advance(-1)}><ChevronLeft /></button>
              <p aria-live="polite"><small>{index + 1} / {photos.length}</small>{photos[index].caption}{(stay.model3d.photoOnly || stay.slug === maheStay) && <small>Via {photos[index].sourceLabel}</small>}</p>
              <button aria-label="Next illustration" onClick={() => advance(1)}><ChevronRight /></button>
            </div>
          </div>
        </Overlay>
      )}
    </section>
  );
}

function Tariff({ stay }: { stay: StayProperty }) {
  const { getEffectiveQuote, currency, checkIn, checkOut } = useRarestPreferences();
  const [selected, setSelected] = useState(0);
  const tier = stay.suiteTiers[selected];
  const quote = getEffectiveQuote(stay, tier.multiplier);
  const { totalInr, estimatedTaxInr, nights, closedNote } = quote;
  const google = new URL(stay.pricing.bookingSearchUrl);
  google.searchParams.set("checkin", checkIn);
  google.searchParams.set("checkout", checkOut);
  const amount = (value: number) => formatTariff(value, currency);
  // USD rows round to tens. Sum the displayed components so the receipt reconciles.
  const gross = currency === "INR" ? totalInr + estimatedTaxInr
    : (quote.totalUsd + quote.estimatedTaxUsd) * USD_EXCHANGE_RATE;
  return (
    <section className="tariff chapter" id="tariff">
      <div className="section-head"><h2>Dates &amp; rates</h2><CurrencySwitch /></div>
      <div className="tariff-grid">
        <div>
          <div className="tariff-dates"><StayDates /><SeasonPicker /></div>
          <div className="tiers" role="group" aria-label="Choose a room or suite">
            {stay.suiteTiers.map((room, i) => (
              <button key={room.name} aria-pressed={i === selected} onClick={() => setSelected(i)}>
                <span>{room.name}<small>{room.highlight}</small></span>
                {room.areaSqm && <span>{room.areaSqm} m²</span>}
              </button>
            ))}
          </div>
        </div>
        <div className="receipt">
          <div aria-live="polite">
            <p className="location">{quote.seasonLabel}</p>
            <h3>{tier.name}</h3>
            {closedNote ? <p className="my-6 text-[var(--rose)]">{closedNote}</p> : (
              <>
                <dl>
                  <div><dt>Average per night</dt><dd>{amount(quote.nightlyInr)}</dd></div>
                  <div><dt>Subtotal for {nights} night{nights === 1 ? "" : "s"}</dt><dd>{amount(totalInr)}</dd></div>
                  <div><dt>Estimated GST ({stay.pricing.taxRate * 100}%)</dt><dd>{amount(estimatedTaxInr)}</dd></div>
                  <div><dt>Total stay</dt><dd>{amount(gross)}</dd></div>
                </dl>
                <p className="fine-print">{quote.source === "live-web" ? "Estimate based on a public web rate" : "Seasonal estimate"} for two guests{selected ? ", adjusted for this suite" : ""}. Confirm with the property before booking.</p>
                <VerifyRates slug={stay.slug} />
              </>
            )}
          </div>
          <div className="booking-links">
            <a href={stay.pricing.officialUrl} target="_blank" rel="noopener noreferrer">Official website <ArrowUpRight /></a>
            <a href={google.href} target="_blank" rel="noopener noreferrer">Google Hotels <ArrowUpRight /></a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function StayDossierClient({ slug }: { slug: string }) {
  const stay = getStayBySlug(slug)!;
  const { getEffectiveQuote, open3DModal, active3DModal } = useRarestPreferences();
  useEffect(() => {
    if (!hasWalkthrough(slug)) return;
    const entry = window.location.hash;
    if (entry === "#pool-walk") open3DModal(stay, "pool");
    if (entry === "#suite-walk") open3DModal(stay, "suite-walk");
    if (entry === "#palace-walk") open3DModal(stay, "explore");
  }, [slug, stay, open3DModal]);
  const { coordinates, signatureSuite } = stay;
  const pairings = STAYS.filter(other => other.slug !== slug).sort((a, b) => {
    const affinity = (other: StayProperty) => Number(other.mood === stay.mood) * 2 + Number(other.state === stay.state);
    return affinity(b) - affinity(a);
  }).slice(0, 2);

  return (
    <>
      <Masthead dossier />
      <main id="main">
        <PhotoEssay stay={stay} />
        <div className="frame monograph">
          <section className="intro chapter">
            <div>
              <p className="location">{stay.moodLabel}</p>
              <h2>{stay.architecturalStyle}</h2>
              <Atmosphere stay={stay} />
            </div>
            <div>
              <p>{stay.editorialSummary}</p>
              <p>{stay.architecturalNote}</p>
            </div>
          </section>
          <section id="studio" className="chapter">
            <div className="section-head">
              <h2>3D Studio</h2>
              {hasWalkthrough(slug) ? (
                <button className="pill primary" onClick={() => open3DModal(stay, "explore")}><Gamepad2 />{slug === palaceStay ? "Walk the palace" : "Walk the hotel"}</button>
              ) : <p className="fine-print">Drag to orbit. Pinch or scroll to zoom.</p>}
            </div>
            <Stay3DStudio stay={stay} initialMode={hasWalkthrough(slug) ? "estate" : "spatial"} variant="inline" paused={!!active3DModal} />
            <p className="scale-note">{stay.model3d.scaleNote}.{hasWalkthrough(slug) ? (
              <> Room numbers, layouts and views are illustrative. <a href="/models/terrace/sources.txt" target="_blank" rel="noreferrer">3D credits and sources</a></>
            ) : !stay.model3d.photoOnly && " Model proportions and illustrated depth are approximate."}</p>
          </section>
          <section className="suite chapter">
            <StayPhoto photo={stay.photos[2]} />
            <div>
              <p className="location">{stay.model3d.photoOnly ? "Accommodation" : "Signature suite"}{signatureSuite.areaSqm && ` / ${signatureSuite.areaSqm} m²`}</p>
              <h2>{signatureSuite.name}</h2>
              <p>{signatureSuite.description}</p>
              {signatureSuite.keyElements.length > 0 && <ul>{signatureSuite.keyElements.map(element => <li key={element}>{element}</li>)}</ul>}
              {hasWalkthrough(slug) && (
                <button className="pill primary" onClick={() => open3DModal(stay, "suite-walk")}><Gamepad2 />{slug === maheStay ? "Walk the room" : "Walk the suite"}</button>
              )}
            </div>
          </section>
          <Tariff stay={stay} />
          <section className="chapter">
            <h2>{stay.model3d.photoOnly ? "Colour palette" : "Material palette"}</h2>
            <div className="materials">
              {stay.materials.map(mat => (
                <figure key={mat.name}>
                  <div className="material-swatch" data-grain={mat.grain}
                    style={{ "--swatch-a": mat.hex, "--swatch-b": mat.secondaryHex } as CSSProperties} />
                  <figcaption><h3>{mat.name}</h3>{mat.origin && <p>{mat.origin}</p>}{mat.finish && <p>{mat.finish}</p>}</figcaption>
                </figure>
              ))}
            </div>
          </section>
          <section className="ritual chapter">
            <div>
              <h2>{stay.model3d.photoOnly ? "Getting there" : "Arrival ritual"}</h2>
              {!stay.model3d.photoOnly && <p>{stay.arrivalRitual}</p>}
              <dl>
                <div><dt>{stay.model3d.photoOnly ? "Approx. location" : "Coordinates"}</dt><dd>{coordinates.lat}° N, {coordinates.lng}° E</dd></div>
                <div><dt>Elevation</dt><dd>{stay.elevationMeters.toLocaleString("en-IN")} m</dd></div>
                <div><dt>{stay.model3d.photoOnly ? "Arrival airport" : "Nearest airport"}</dt><dd>{stay.nearestAirport}</dd></div>
                <div><dt>Best months</dt><dd>{stay.bestMonths}</dd></div>
                {stay.yearBuilt && <div><dt>Built</dt><dd>{stay.yearBuilt}</dd></div>}
              </dl>
            </div>
            <StayPhoto photo={stay.photos[1]} />
          </section>
          <section className="chapter">
            <h2>Pair with another sanctuary</h2>
            <div className="gallery pairings">
              {pairings.map(other => <StayGalleryCard key={other.slug} stay={other} quote={getEffectiveQuote(other)} />)}
            </div>
          </section>
        </div>
      </main>
      <ColophonFooter />
    </>
  );
}
