import { describe, expect, it } from 'vitest';
import {
  cleanName,
  formatDiameter,
  formatDistance,
  formatUtc,
  rulerPosition,
  splitName,
} from './format.js';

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

describe('splitName', () => {
  it('splits a numbered asteroid with a provisional designation', () => {
    expect(splitName('481457 (2006 XD2)')).toEqual({ number: '481457', title: '2006 XD2', alt: null });
  });

  it('splits a named asteroid', () => {
    expect(splitName('433 Eros (A898 PA)')).toEqual({ number: '433', title: 'Eros', alt: 'A898 PA' });
    expect(splitName('99942 Apophis')).toEqual({ number: '99942', title: 'Apophis', alt: null });
  });

  it('keeps a provisional-only name whole', () => {
    expect(splitName('(2010 VQ)')).toEqual({ number: null, title: '2010 VQ', alt: null });
  });
});

describe('rulerPosition', () => {
  it('maps the ends of the log ruler to 0 and 1', () => {
    expect(rulerPosition(0.1)).toBe(0);
    expect(rulerPosition(300)).toBe(1);
  });

  it('clamps distances off the ruler', () => {
    expect(rulerPosition(0.001)).toBe(0);
    expect(rulerPosition(5000)).toBe(1);
  });

  it('is logarithmic: each factor of ten is the same length', () => {
    const decade = rulerPosition(1) - rulerPosition(0.1);
    expect(rulerPosition(10) - rulerPosition(1)).toBeCloseTo(decade, 10);
  });
});
