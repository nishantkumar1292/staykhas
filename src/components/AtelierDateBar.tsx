"use client";

import { CalendarDays, Check, ChevronDown, LoaderCircle, RefreshCw, SunMedium } from "lucide-react";
import { getDatePresets } from "@/lib/pricing/engine";
import { plusDays, useRarestPreferences } from "./RarestPreferencesProvider";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

export function StayDates() {
  const { today, checkIn, checkOut, setDateRange } = useRarestPreferences();
  return (
    <div className="date-fields">
      {["Check-in", "Check-out"].map((label, i) => {
        const date = i ? checkOut : checkIn;
        return (
          <label className="date-field" key={label}>
            <CalendarDays />
            <span><small>{label}</small>{dateFormat.format(new Date(date))}</span>
            <input type="date" aria-label={label} value={date}
              min={i ? plusDays(checkIn, 1) : today} max={i ? plusDays(checkIn, 30) : undefined}
              onClick={event => { try { event.currentTarget.showPicker?.(); } catch { /* Native picker */ } }}
              onChange={event => {
                const value = event.currentTarget.value;
                if (!value || !event.currentTarget.validity.valid) return;
                if (i) setDateRange(checkIn, value);
                else setDateRange(value, checkOut);
              }} />
          </label>
        );
      })}
    </div>
  );
}

export function SeasonPicker() {
  const { today, checkIn, checkOut, setDateRange } = useRarestPreferences();
  const presets = getDatePresets(new Date(today));
  const preset = presets.find(p => p.checkIn === checkIn && p.checkOut === checkOut);
  return (
    <label className="date-field season">
      <SunMedium />
      <span><small>Seasonal dates</small>{preset?.label ?? "Custom dates"}</span>
      <ChevronDown size={15} />
      <select aria-label="Seasonal dates" value={preset?.id ?? ""} onChange={e => {
        const next = presets.find(p => p.id === e.target.value);
        if (next) setDateRange(next.checkIn, next.checkOut);
      }}>
        <option disabled value="">Custom dates</option>
        {presets.map(p => <option key={p.id} value={p.id}>{p.label} — {p.subtitle}</option>)}
      </select>
    </label>
  );
}

export function CurrencySwitch() {
  const { currency, setCurrency } = useRarestPreferences();
  return (
    <div className="segmented" role="group" aria-label="Currency">
      <button aria-pressed={currency === "INR"} onClick={() => setCurrency("INR")}>₹ INR</button>
      <button aria-pressed={currency === "USD"} onClick={() => setCurrency("USD")}>$ USD</button>
    </div>
  );
}

export function VerifyRates({ slug = "all" }: { slug?: string }) {
  const { verification, verifyLiveRates, liveQuotes } = useRarestPreferences();
  const status = verification?.selection === slug ? verification.status : undefined;
  const count = Object.values(liveQuotes).filter(q => (slug === "all" || slug === q.slug) && q.source === "live-web").length;
  const loading = status === "loading";
  const feedback = status === "error" ? "Check unavailable. Try again."
    : status === "done" ? count ? (slug === "all" ? `${count} web estimates found` : "Web estimate found")
      : "No web rates. Seasonal estimate shown." : "";
  return (
    <div className="verify">
      <button className="pill primary" onClick={() => void verifyLiveRates(slug)} disabled={loading}>
        {loading ? <LoaderCircle className="animate-spin" /> : status === "done" && count ? <Check /> : <RefreshCw />}
        {loading ? "Checking rates…" : "Verify Live Rates"}
      </button>
      <span role="status">{feedback}</span>
    </div>
  );
}

export function AtelierDateBar() {
  const { priceDisplayMode, setPriceDisplayMode } = useRarestPreferences();
  return (
    <section aria-label="Plan your dates" className="frame atelier">
      <StayDates />
      <SeasonPicker />
      <div className="rate-options">
        <div className="segmented" role="group" aria-label="Tariff display">
          <button aria-pressed={priceDisplayMode === "nightly"} onClick={() => setPriceDisplayMode("nightly")}>Per night</button>
          <button aria-pressed={priceDisplayMode === "total"} onClick={() => setPriceDisplayMode("total")}>Total stay</button>
        </div>
        <CurrencySwitch />
      </div>
      <VerifyRates />
    </section>
  );
}
