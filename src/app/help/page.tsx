import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, PageShell } from '@/components/info/PageShell';
import { SUPPORT_EMAIL } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Help Centre | Ullu Play',
  description: 'Answers about Ullu Play passes, payments, OTP sign in, devices and your account.',
};

const TOPICS: { title: string; faqs: { q: string; a: string }[] }[] = [
  {
    title: 'Getting started',
    faqs: [
      { q: 'What is Ullu Play?', a: 'Ullu Play is a streaming platform for bold Originals and web series made for adults. Watch in the browser on your phone, laptop or TV.' },
      { q: 'How do I sign in?', a: 'Enter your mobile number, and we will text you a one-time code (OTP). Type in the code and you are in — no password needed.' },
      { q: 'OTP nahi aa raha?', a: 'Check the number is correct and your phone has network. Wait a minute and tap Resend OTP. If DND or an SMS blocker is on, check that too.' },
    ],
  },
  {
    title: 'Passes & payments',
    faqs: [
      { q: 'What passes are available?', a: 'Ullu Play sells short prepaid passes. The plans page always shows the latest options and prices.' },
      { q: 'Does my pass renew automatically?', a: 'No. A pass simply runs out at the end of its period. We never charge you again unless you buy another pass.' },
      { q: 'Paise kat gaye par pass active nahi hua?', a: 'Bank confirmation can take a few minutes — refresh after 5–10 minutes. If the pass still does not show, email us your mobile number and transaction ID and we will switch it on.' },
      { q: 'Can I get a refund?', a: 'Passes are final and non-refundable once bought. If a payment failed on the bank or gateway side, the money returns to you automatically.' },
    ],
  },
  {
    title: 'Watching',
    faqs: [
      { q: 'Which devices can I use?', a: 'Any modern browser on Android, iPhone, iPad, laptops and smart TVs. See Supported Devices for details.' },
      { q: 'Video ruk raha hai?', a: 'Check your internet connection and refresh the page. If it keeps happening, email us the title name and your device.' },
      { q: 'How much data does streaming use?', a: 'Roughly 0.3 GB/hour on Data Saver, 0.7 GB/hour in SD and 1.5–3 GB/hour in HD.' },
    ],
  },
  {
    title: 'Account',
    faqs: [
      { q: 'Where can I see my pass?', a: 'Open Account from the top bar. It shows your current pass and how many days are left.' },
      { q: 'How do I delete my account?', a: 'Write to us from the support email with your registered mobile number and we will delete your account as described in our Privacy Policy.' },
    ],
  },
];

const slug = (t: string) => t.toLowerCase().replace(/[^a-z]+/g, '-');

export default function HelpPage() {
  return (
    <PageShell eyebrow="Help Centre" title="How can we help?" intro="Find quick answers about passes, payments, sign in and watching.">
      <div className="grid gap-3 sm:grid-cols-4">
        {TOPICS.map((t) => (
          <a
            key={t.title}
            href={`#${slug(t.title)}`}
            className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-center text-sm font-medium text-white no-underline transition hover:border-[var(--brand-1)]/60 hover:bg-white/[0.06]"
          >
            {t.title}
          </a>
        ))}
      </div>

      <div className="mt-14 space-y-14">
        {TOPICS.map((t) => (
          <section key={t.title} id={slug(t.title)} className="scroll-mt-24">
            <h2 className="m-0 text-xl font-bold text-white">{t.title}</h2>
            <div className="mt-5 space-y-3">
              {t.faqs.map((f) => (
                <details key={f.q} className="info-faq rounded-2xl border border-white/10 bg-white/[0.03] open:bg-white/[0.05]">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 px-6 py-5 font-medium text-white">
                    {f.q}
                    <span className="faq-icon text-2xl leading-none text-white/50 transition-transform">+</span>
                  </summary>
                  <p className="m-0 px-6 pb-5 text-sm leading-relaxed text-white/60">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <Card className="mt-16 flex flex-col items-center gap-5 text-center sm:flex-row sm:justify-between sm:text-left">
        <div>
          <h2 className="m-0 text-xl font-bold text-white">Still need help?</h2>
          <p className="m-0 mt-1 text-sm text-white/55">Our support team usually replies within 24 hours.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/contact" className="rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white no-underline transition hover:bg-white/10">
            Contact Us
          </Link>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-brand rounded-full px-6 py-3 text-sm font-semibold no-underline">
            Email support
          </a>
        </div>
      </Card>
    </PageShell>
  );
}
