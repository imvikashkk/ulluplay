import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Card, PageShell } from '@/components/info/PageShell';

export const metadata: Metadata = {
  title: 'Supported Devices | Ullu Play',
  description: 'Watch Ullu Play in the browser on Android, iPhone, laptops and smart TVs.',
};

const DEVICES: { name: string; req: string[]; icon: ReactNode }[] = [
  {
    name: 'Android phones & tablets',
    req: ['Android 8.0 or later', 'Latest Chrome browser', 'Add to home screen for quick access'],
    icon: <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.5h2" /></>,
  },
  {
    name: 'iPhone & iPad',
    req: ['iOS / iPadOS 15 or later', 'Safari or Chrome', 'Add to home screen for quick access'],
    icon: <><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M10.5 5h3" /></>,
  },
  {
    name: 'Laptops & desktops',
    req: ['Latest Chrome, Edge, Firefox or Safari', 'Windows, macOS & Linux', 'Full HD in supported browsers'],
    icon: <><rect x="2.5" y="4" width="19" height="16" rx="2" /><path d="M2.5 8.5h19M5.5 6.3h.01M8 6.3h.01" /></>,
  },
  {
    name: 'Smart TVs',
    req: ['Open Ullu Play in your TV’s web browser', 'Or cast / screen-mirror from your phone', 'Or connect a laptop over HDMI'],
    icon: <><rect x="2.5" y="4" width="19" height="13" rx="1.5" /><path d="M12 17v3.5M8 20.5h8" /></>,
  },
];

const SPEEDS = [
  { q: 'Data Saver', s: '1 Mbps' },
  { q: 'SD (480p)', s: '3 Mbps' },
  { q: 'HD (720p)', s: '4 Mbps' },
  { q: 'Full HD (1080p)', s: '6 Mbps' },
];

export default function DevicesPage() {
  return (
    <PageShell
      eyebrow="Supported Devices"
      title={<>Watch on <span className="brand-text">every screen</span></>}
      intro="Ullu Play runs right in your browser — no app download needed. Here's what works best."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {DEVICES.map((d) => (
          <Card key={d.name}>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-1)]/20 to-[var(--brand-3)]/10 text-[var(--brand-3)] ring-1 ring-white/10">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {d.icon}
              </svg>
            </div>
            <h2 className="m-0 mt-5 text-lg font-semibold text-white">{d.name}</h2>
            <ul className="m-0 mt-3 list-none space-y-1.5 p-0 text-sm text-white/55">
              {d.req.map((r) => (
                <li key={r} className="flex gap-2">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--brand-3)]" />
                  {r}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      <h2 className="m-0 mt-16 text-2xl font-bold text-white">Recommended internet speed</h2>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {SPEEDS.map((s) => (
          <Card key={s.q} className="text-center">
            <p className="brand-text m-0 text-3xl font-extrabold">{s.s}</p>
            <p className="m-0 mt-1 text-sm text-white/55">{s.q}</p>
          </Card>
        ))}
      </div>
      <p className="m-0 mt-4 text-xs text-white/40">Video quality adjusts automatically to your connection.</p>
    </PageShell>
  );
}
