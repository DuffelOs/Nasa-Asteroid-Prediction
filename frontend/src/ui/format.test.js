import { describe, expect, it } from 'vitest';
import { formatDiameter, formatDistance, formatUtc, cleanName } from './format.js';

describe('format', () => {
  it('formats diameter ranges in metres or km', () => {
    expect(formatDiameter(7.6, 17)).toBe('8–17 m');
    expect(formatDiameter(560, 1250)).toBe('560 m–1.3 km');
    expect(formatDiameter(1100, 2400)).toBe('1.1–2.4 km');
  });

  it('formats miss distance in lunar distances and km', () => {
    expect(formatDistance(4.5572, 1752567.8)).toBe('4.56 LD (1.75 million km)');
    expect(formatDistance(0.5, 192000)).toBe('0.50 LD (192,000 km)');
  });

  it('formats a UTC timestamp', () => {
    expect(formatUtc(new Date(Date.UTC(2026, 11, 12, 4, 55)))).toBe('Dec 12, 2026, 04:55 UTC');
  });

  it('removes NASA parentheses from provisional names', () => {
    expect(cleanName('(2010 VQ)')).toBe('2010 VQ');
    expect(cleanName('481457 (2006 XD2)')).toBe('481457 (2006 XD2)');
  });
});
