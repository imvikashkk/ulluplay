import Image from 'next/image';
import { INK } from '@/lib/brand';

// Full-screen OTT poster wall for /auth and /subscription — tilted columns of series posters drifting
// up/down, under a dark vignette. Real (non-bold) content posters, repeated.

const CDN = 'https://avhp.b-cdn.net';

const IMG_POSTERS = [
  `${CDN}/Yeh_Sali_Aashqi-Poster.png`,
  `${CDN}/Pati_Patni_aur_Ex_Girlfriend-Poster.png`,
  `${CDN}/Landlord_Ki_Beti_Se_Pyaar-Poster.png`,
  `${CDN}/Teacher_Se_Attraction-Poster.png`,
];

// Repeated so one column is taller than the screen and the drift loops without a gap
const POSTERS = Array.from({ length: 5 }, () => IMG_POSTERS).flat();

function PosterCard({ src }: { src: string }) {
  return (
    <div
      className="relative w-full aspect-[2/3] overflow-hidden rounded-lg"
      style={{
        background: 'linear-gradient(160deg, #3a1218 0%, #140606 100%)',
        boxShadow: '0 10px 30px -10px rgba(0,0,0,.9), inset 0 0 0 1px rgba(255,255,255,.06)',
      }}
    >
      {/* Eager: the wall is on screen from the first paint (one of these is the page's LCP), and there are
          only 4 distinct URLs, so the repeats come from cache */}
      <Image src={src} alt="" fill sizes="150px" loading="eager" style={{ objectFit: 'cover' }} />
    </div>
  );
}

const COLUMNS = 16;

export default function PosterBackdrop({ dim = 0 }: { dim?: number }) {
  return (
    <div className="fixed inset-0 overflow-hidden" aria-hidden style={{ background: INK }}>
      <style>{`
        @keyframes kpUp   { from { transform: translateY(0); }    to { transform: translateY(-50%); } }
        @keyframes kpDown { from { transform: translateY(-50%); } to { transform: translateY(0); } }
        .kp-up   { animation: kpUp 90s linear infinite; }
        .kp-down { animation: kpDown 90s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .kp-up, .kp-down { animation: none; } }
      `}</style>

      {/* Tilted wall, oversized so the rotation never shows an edge */}
      <div
        className="absolute left-1/2 top-1/2 grid gap-3"
        style={{
          gridTemplateColumns: `repeat(${COLUMNS}, 150px)`,
          transform: 'translate(-50%, -50%) rotate(-12deg)',
        }}
      >
        {Array.from({ length: COLUMNS }, (_, c) => {
          // Rotate the list per column so neighbours never line up the same poster
          const k = (c * 7) % POSTERS.length;
          const list = [...POSTERS.slice(k), ...POSTERS.slice(0, k)];
          return (
            <div key={c} className="overflow-hidden" style={{ height: '220vh', marginTop: c % 2 ? '-90px' : 0 }}>
              <div className={`flex flex-col gap-3 ${c % 2 ? 'kp-down' : 'kp-up'}`}>
                {[...list, ...list].map((p, i) => (
                  <PosterCard key={i} src={p} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Dark overlay + vignette so the form stays the hero */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 70% 65% at 50% 50%, rgba(12,8,9,.68) 0%, rgba(12,8,9,.88) 100%),
            linear-gradient(to bottom, rgba(12,8,9,.6), transparent 25%, transparent 75%, rgba(12,8,9,.85)),
            rgba(12,8,9,${dim})`,
        }}
      />
    </div>
  );
}
