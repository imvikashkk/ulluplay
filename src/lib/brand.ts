// Site theme — shared by server and client components (kept out of 'use client' files on purpose).
// Every component reads its colours from here, so a sister site (tadkagold, …) re-themes by editing only this file.
export const INK = '#0C0809';
export const PANEL = '#17110F';
export const LINE = 'rgba(245,239,230,.12)';
export const CREAM = '#F5EFE6';
export const YELLOW = '#FACC15'; // accent (text, borders, icons)
export const RED = '#EF233C'; // second accent (badges, errors)

// Big accent surfaces: selected plan, Pay / CTA buttons, membership pass (a colour or a gradient)
export const ACCENT_FILL = YELLOW;
// Wordmark fill (colour or gradient) and the hard offset shadow under the wordmark / CTA buttons
export const LOGO_FILL = YELLOW;
export const SHADOW = RED;
// Line under the site header (colour or gradient)
export const RULE = LINE;
// Animated "hot" word + login button on /auth
export const HOT_GRADIENT = `linear-gradient(90deg, #ff4d6d, ${YELLOW}, #ff9a3c, #ff4d6d)`;
export const BTN_GRADIENT = `linear-gradient(90deg, #d90429, ${RED}, #ff7a18, ${YELLOW}, #ff7a18, ${RED}, #d90429)`;
// Info pages' brand-text gradient (left → right)
export const BRAND_STOPS = ['#ef233c', '#ff7a18', '#facc15'] as const;

// Text on the animated /auth login button (BTN_GRADIENT)
export const BTN_TEXT = '#fff';
// Colour swatches shown on /press
export const PRESS_COLORS = [
  { name: 'Ullu Yellow', hex: YELLOW },
  { name: 'Play Red', hex: RED },
  { name: 'Cream', hex: CREAM },
  { name: 'Ink', hex: INK },
];

// CSS variables for places that can't take a JS value (Tailwind classes, globals.css) — set on <html>
export const CSS_VARS = {
  '--k-ink': INK,
  '--k-cream': CREAM,
  '--k-accent': YELLOW,
  '--k-red': RED,
  '--brand-1': BRAND_STOPS[0],
  '--brand-2': BRAND_STOPS[1],
  '--brand-3': BRAND_STOPS[2],
} as Record<string, string>;
