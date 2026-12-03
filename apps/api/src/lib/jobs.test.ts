import { describe, expect, it } from 'vitest';
import { cleanText, fitsLocation, homeCities } from './jobs.js';

describe('cleanText', () => {
  it('keeps bullet lines but strips HTML', () => expect(cleanText('<ul><li>Built  APIs</li><li>Led team</li></ul>')).toBe('Built APIs\nLed team'));
  it('keeps typed newlines', () => expect(cleanText('- one\r\n- two\n\n\n\n- three')).toBe('- one\n- two\n\n- three'));
});

describe('fitsLocation', () => {
  const cities = homeCities('Jaipur, Gurgaon, Remote');
  it('drops "Remote" from the city list', () => expect(cities).toEqual(['Jaipur', 'Gurgaon']));
  it.each([
    ['Gurugram, Haryana, India', 'Onsite', true],
    ['Jaipur', 'Hybrid', true],
    ['Bengaluru, India', 'Onsite', false],
    ['Berlin', 'Onsite', false],
    ['India', 'Remote', true],
    ['', 'Remote', true],
    ['Worldwide', 'Remote', true],
    ['Remote Globally', '', true],
    ['USA', 'Remote', false],
    ['Remote - US', '', false],
    ['EMEA', 'Remote', false],
    ['Indiana', 'Remote', false]
  ])('%s / %s → %s', (loc, mode, ok) => expect(fitsLocation(loc, mode, cities)).toBe(ok));
  it('accepts any Indian city when no cities are set', () => expect(fitsLocation('Pune, India', 'Onsite', [])).toBe(true));
});
