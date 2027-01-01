"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Box, Gamepad2, MapPin, Pause, Play } from "lucide-react";
import { getStayBySlug } from "@/data/stays";
import { formatTariff } from "@/lib/pricing/engine";
import { useRarestPreferences } from "./RarestPreferencesProvider";
import { StayPhoto } from "./StayPhoto";

const slides = [
  "taj-lake-palace", "oberoi-amarvilas", "khyber-gulmarg", "amanbagh", "taj-exotica-andamans",
].map(slug => getStayBySlug(slug)!);

export function EditorialHero() {
  const { currency, getEffectiveQuote, open3DModal, overlay, active3DModal } = useRarestPreferences();
  const hero = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(true);
  const [visible, setVisible] = useState(false);
  const stay = slides[index];
  const quote = getEffectiveQuote(stay);
  const running = !paused && visible && !overlay && !active3DModal;

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => setPaused(reduced.matches);
    preference();
    reduced.addEventListener("change", preference);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(hero.current!);
    return () => {
      reduced.removeEventListener("change", preference);
      observer.disconnect();
    };
  }, []);

  return (
    <section className="cover" ref={hero} aria-label="Featured stays" aria-roledescription="carousel"
      data-started={visible} data-running={running} onFocus={e => { if (e.target.matches(":focus-visible")) setPaused(true); }}>
      {slides.map((item, i) => (
        <div key={item.slug} aria-hidden={index !== i} className="cover-slide" data-stay={item.slug}>
          <StayPhoto photo={item.photos[0]} priority={i === 0} />
        </div>
      ))}
      <div className="frame cover-inner">
        <h1>Forget the destination.<br /><em>Choose the architecture.</em></h1>
        <div className="cover-controls">
          <div className="cover-stay">
            <Link href={`/stay/${stay.slug}`} className="cover-title">
              <small><MapPin size={14} />{stay.region}</small>
              <span>{stay.name}<ArrowUpRight size={21} /></span>
            </Link>
            <Link href={`/stay/${stay.slug}#tariff`} className="rate-pill" title={quote.sourceName}>
              {quote.source === "live-web" && <span className="live-dot" />}
              {formatTariff(quote.nightlyInr, currency)} <span>/ night</span>
            </Link>
          </div>
          <div className="cover-tours">
            <button className="pill step-inside" onClick={() => open3DModal(stay)}><Box /> Walk in 3D</button>
            <button className="pill outline-light" onClick={() => open3DModal(stay, "explore")}
              title="Choose an anime traveler and explore with your keyboard and mouse"><Gamepad2 /> Play 3D</button>
          </div>
          <div className="cover-index">
            {slides.map((slide, i) => (
              <button key={slide.slug} aria-label={`Show ${slide.name}`} aria-pressed={i === index}
                onClick={() => { setIndex(i); setPaused(true); }}>
                0{i + 1}
                {i === index && <span className="progress"><i onAnimationEnd={() => {
                  if (running) setIndex((i + 1) % slides.length);
                }} /></span>}
              </button>
            ))}
            <button aria-label={paused ? "Play slideshow" : "Pause slideshow"} onClick={() => setPaused(!paused)}>
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
