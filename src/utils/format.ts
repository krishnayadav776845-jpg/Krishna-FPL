export function formatLakhs(lakhs: number | undefined | null): string {
  const val = Number(lakhs || 0);
  if (val >= 100) {
    const cr = val / 100;
    return `₹${Number.isInteger(cr) ? cr.toFixed(0) : cr.toFixed(2)} Cr`;
  }
  return `₹${Math.round(val)} L`;
}

export function formatBudgetCompact(lakhs: number | undefined | null): string {
  const val = Number(lakhs || 0);
  return `₹${(val / 100).toFixed(2)} Cr`;
}

export function sanitizeId(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || `item_${Date.now()}`;
}

export function sanitizeRoomCode(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, '')
    .slice(0, 16);
}

export function generateRoomCode(): string {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `FPL${suffix}`;
}

export function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('') || 'FP'
  );
}

export function roleShort(role: string): string {
  if (role === 'Wicketkeeper') return 'WK';
  if (role === 'All-Rounder') return 'AR';
  if (role === 'Bowler') return 'BOWL';
  return 'BAT';
}

export function isSafeUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('/src/assets/')) {
    return true;
  }
  if (url.startsWith('data:image/')) {
    return url.length < 145000;
  }
  return false;
}

export const TEAM_COLOR_PRESETS = [
  { name: 'Royal Gold', primary: '#D4AF37', secondary: '#0B132B' },
  { name: 'Emerald Strike', primary: '#10B981', secondary: '#064E3B' },
  { name: 'Crimson Blaze', primary: '#EF4444', secondary: '#450A0A' },
  { name: 'Cobalt Titans', primary: '#3B82F6', secondary: '#172554' },
  { name: 'Amethyst Kings', primary: '#A855F7', secondary: '#2E1065' },
  { name: 'Sunset Orange', primary: '#F97316', secondary: '#431407' },
  { name: 'Cyan Sharks', primary: '#06B6D4', secondary: '#083344' },
  { name: 'Rose Panthers', primary: '#EC4899', secondary: '#500724' },
];
