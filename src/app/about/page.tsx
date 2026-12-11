import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, PageShell } from '@/components/info/PageShell';

export const metadata: Metadata = {
  title: 'About Us | Ullu Play',
  description: 'Ullu Play is a streaming home for bold Originals and web series made for adults. A Zenz World & Kaama OTT product.',
};

const VALUES = [
  { title: 'Bold, adult stories', body: 'Web series and Originals made for grown-up audiences — drama, romance, thrillers and more, told without holding back.' },
  { title: 'Short, simple passes', body: 'No long commitments and nothing renews on its own. Buy a pass, watch as much as you like until it runs out.' },
  { title: 'Sign in with just your number', body: 'No passwords to remember. Your mobile number and a one-time code (OTP) are all you need.' },
  { title: 'Private & secure', body: 'Your viewing stays your business. Payments run through trusted gateways and we never store your card or UPI details.' },
];

const STATS = [
  { k: 'Web', v: 'No app download needed' },
  { k: 'HD', v: 'Full HD streaming' },
  { k: 'OTP', v: 'Password-free sign in' },
  { k: '0', v: 'Auto-renewals' },
];

export default function AboutPage() {
  return (
    <PageShell
      eyebrow="About Us"
      title={<>Masti Hai To <span className="brand-text">Mast Hai</span></>}
      intro="Ullu Play brings bold Originals and binge-worthy web series to your phone, laptop and TV — easy to start, easy on the pocket."
    >
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
        <div className="space-y-5 leading-relaxed text-white/65">
          <h2 className="m-0 text-2xl font-bold text-white">Why we built Ullu Play</h2>
          <p className="m-0">
            Grown-up audiences want stories that feel real and don&apos;t talk down to them. Too often those stories are
            hidden behind expensive yearly plans. We built Ullu Play so anyone can start watching in minutes with a
            short, affordable pass.
          </p>
          <p className="m-0">
            Ullu Play is a product of{' '}
            <a href="https://zenzworld.com" target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-4 hover:text-[var(--brand-3)]">
              Zenz World
            </a>{' '}
            &amp;{' '}
            <a href="https://kaamaott.com" target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-4 hover:text-[var(--brand-3)]">
              Kaama OTT
            </a>
            .
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {STATS.map((s) => (
            <Card key={s.v} className="text-center">
              <p className="brand-text m-0 text-4xl font-extrabold">{s.k}</p>
              <p className="m-0 mt-2 text-sm text-white/55">{s.v}</p>
            </Card>
          ))}
        </div>
      </div>

      <h2 className="m-0 mt-20 text-center text-2xl font-bold text-white">What we believe in</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {VALUES.map((v) => (
          <Card key={v.title}>
            <h3 className="m-0 text-lg font-semibold text-white">{v.title}</h3>
            <p className="m-0 mt-2 text-sm leading-relaxed text-white/55">{v.body}</p>
          </Card>
        ))}
      </div>

      <div className="mt-16 text-center">
        <Link href="/subscription" className="btn-brand inline-block rounded-full px-7 py-3 font-semibold no-underline">
          See plans
        </Link>
      </div>
    </PageShell>
  );
}
