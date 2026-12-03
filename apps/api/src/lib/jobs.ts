import { createHash } from 'node:crypto';

/** Strips HTML and control chars; keeps line breaks so bullet lists survive. */
export const cleanText = (value: unknown, max = 30_000) => String(value ?? '')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<(br|\/p|\/li|\/div|\/h\d)\b[^>]*>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/\r\n?/g, '\n')
  .replace(/[^\S\n]+/g, ' ')
  .replace(/ ?\n ?/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim().slice(0, max);

const normalize = (value: string) => cleanText(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function normalizedJobKey(company: string, title: string, applicationUrl = '') {
  let url = applicationUrl.trim().toLowerCase();
  try { const u = new URL(url); url = `${u.hostname}${u.pathname}`.replace(/\/$/, ''); } catch { /* optional URL */ }
  return createHash('sha256').update(`${normalize(company)}|${normalize(title)}|${url}`).digest('hex');
}

export const contentHash = (value: string) => createHash('sha256').update(value).digest('hex');

const alias = (s: string) => s.toLowerCase().replace(/gurugram/g, 'gurgaon');
/** Cities from a preference string like "Jaipur, Gurgaon, Remote" (Remote is a work mode, not a city). */
export const homeCities = (locations: string) => locations.split(',').map(s => s.trim()).filter(s => s && !/remote/i.test(s));

/**
 * Keeps onsite/hybrid jobs only in the candidate's cities, and remote jobs only if open to India.
 * With no cities set, any Indian location is accepted.
 */
export function fitsLocation(location = '', workMode = '', cities: string[] = []) {
  const loc = alias(location);
  if (cities.length ? cities.some(c => loc.includes(alias(c))) : /\bindia\b/.test(loc)) return true;
  if (!/remote/i.test(`${workMode} ${location}`)) return false;
  const rest = loc.replace(/remote/g, '').replace(/[^a-z]+/g, ' ').trim();
  return !rest || /\b(india|worldwide|anywhere|global|globally|apac|asia)\b/.test(rest);
}
