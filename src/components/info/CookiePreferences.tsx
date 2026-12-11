"use client";

import { useEffect, useState } from "react";

type Prefs = { analytics: boolean; personalisation: boolean; marketing: boolean };

const KEY = "up-cookie-prefs";
const DEFAULTS: Prefs = { analytics: false, personalisation: false, marketing: false };

const CATEGORIES: { key: keyof Prefs | "essential"; title: string; body: string }[] = [
  { key: "essential", title: "Strictly necessary", body: "Needed to keep you signed in, remember your pass and keep the Service secure. These can't be turned off." },
  { key: "analytics", title: "Analytics", body: "Help us understand how people use Ullu Play so we can fix problems and improve streaming quality." },
  { key: "personalisation", title: "Personalisation", body: "Remember your preferences and improve recommendations across your devices." },
  { key: "marketing", title: "Marketing", body: "Let us and our partners show you relevant Ullu Play offers on other sites and apps." },
];

function Toggle({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange?: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-[var(--brand-1)]" : "bg-white/15"} ${disabled ? "opacity-60" : "cursor-pointer"}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

export function CookiePreferences() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [saved, setSaved] = useState(false);

  // Load saved choices after mount (localStorage isn't available during server render).
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) setPrefs({ ...DEFAULTS, ...JSON.parse(raw) });
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, []);

  function save(next: Prefs) {
    setPrefs(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div>
      <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03]">
        {CATEGORIES.map((c) => {
          const essential = c.key === "essential";
          const on = essential ? true : prefs[c.key as keyof Prefs];
          return (
            <div key={c.key} className="flex items-start justify-between gap-6 p-6">
              <div>
                <p className="font-semibold text-white">
                  {c.title}
                  {essential && <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white/60">Always on</span>}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-white/55">{c.body}</p>
              </div>
              <Toggle
                label={c.title}
                on={on}
                disabled={essential}
                onChange={essential ? undefined : () => setPrefs((p) => ({ ...p, [c.key]: !p[c.key as keyof Prefs] }))}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => save(prefs)} className="btn-brand rounded-full px-6 py-3 text-sm font-semibold">
          Save preferences
        </button>
        <button type="button" onClick={() => save({ analytics: true, personalisation: true, marketing: true })} className="rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
          Accept all
        </button>
        <button type="button" onClick={() => save(DEFAULTS)} className="rounded-full px-6 py-3 text-sm font-semibold text-white/60 transition hover:text-white">
          Reject optional
        </button>
        <span role="status" className={`text-sm text-emerald-400 transition ${saved ? "opacity-100" : "opacity-0"}`}>
          ✓ Preferences saved
        </span>
      </div>
    </div>
  );
}
