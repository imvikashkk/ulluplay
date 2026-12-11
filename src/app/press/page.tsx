import type { Metadata } from 'next';
import { Card, PageShell } from '@/components/info/PageShell';
import { SUPPORT_EMAIL } from '@/components/LegalPage';
import { Logo } from '@/components/SiteChrome';

export const metadata: Metadata = {
  title: 'Press | Ullu Play',
  description: 'News, brand assets and media contacts for Ullu Play.',
};

const FACTS = [
  { k: 'Product', v: 'Ullu Play — streaming platform for Originals & web series' },
  { k: 'Company', v: 'Zenz World (zenzworld.com) & Kaama OTT (kaamaott.com)' },
  { k: 'Status', v: 'Live' },
  { k: 'Platforms', v: 'Web — Android, iPhone, laptop & smart TV browsers' },
  { k: 'Pricing', v: 'Short prepaid passes, no auto-renewal' },
  { k: 'Sign in', v: 'Mobile number + OTP' },
];

const COLORS = [
  { name: 'Ullu Yellow', hex: '#FACC15' },
  { name: 'Play Red', hex: '#EF233C' },
  { name: 'Cream', hex: '#F5EFE6' },
  { name: 'Ink', hex: '#0C0809' },
];

export default function PressPage() {
  return (
    <PageShell eyebrow="Press" title="Newsroom" intro="Announcements, brand assets and everything journalists need to write about Ullu Play.">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <p className="m-0 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-3)]">About</p>
          <h2 className="m-0 mt-3 text-xl font-bold text-white">Ullu Play — Masti Hai To Mast Hai</h2>
          <p className="m-0 mt-3 text-sm leading-relaxed text-white/55">
            Ullu Play, from Zenz World and Kaama OTT, is a streaming platform for bold Originals and web series made for
            adult audiences. Viewers sign in with just their mobile number and watch with short, prepaid passes that
            never renew automatically.
          </p>
        </Card>
        <Card>
          <p className="m-0 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-3)]">Fact sheet</p>
          <dl className="m-0 mt-4 space-y-3 text-sm">
            {FACTS.map((f) => (
              <div key={f.k} className="grid grid-cols-[110px_1fr] gap-3">
                <dt className="text-white/40">{f.k}</dt>
                <dd className="m-0 text-white/80">{f.v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <h2 className="m-0 mt-16 text-2xl font-bold text-white">Brand assets</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card className="flex h-44 items-center justify-center !bg-[#0C0809]">
          <Logo size={48} />
        </Card>
        <Card className="flex h-44 items-center justify-center !bg-[#F5EFE6]">
          <Logo size={48} />
        </Card>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        {COLORS.map((c) => (
          <div key={c.hex} className="overflow-hidden rounded-2xl border border-white/10">
            <div className="h-20" style={{ background: c.hex }} />
            <div className="bg-white/[0.03] px-4 py-3">
              <p className="m-0 text-sm font-medium text-white">{c.name}</p>
              <p className="m-0 font-mono text-xs text-white/50">{c.hex}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="m-0 mt-4 text-xs text-white/40">Please don&apos;t stretch, recolour or alter the Ullu Play logo.</p>

      <Card className="mt-16 text-center">
        <h2 className="m-0 text-xl font-bold text-white">Media enquiries</h2>
        <p className="m-0 mt-2 text-sm text-white/55">For interviews, press kits and partnership enquiries, write to us with the subject &quot;Press&quot;.</p>
        <a href={`mailto:${SUPPORT_EMAIL}?subject=Press`} className="btn-brand mt-6 inline-block rounded-full px-7 py-3 font-semibold no-underline">
          {SUPPORT_EMAIL}
        </a>
      </Card>
    </PageShell>
  );
}
