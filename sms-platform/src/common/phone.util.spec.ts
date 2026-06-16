import { countryFor, toE164 } from './phone.util';

describe('phone util', () => {
  it('normalises US numbers to E.164', () => {
    expect(toE164('(415) 555-0123', 'US')).toBe('+14155550123');
    expect(toE164('+14155550123')).toBe('+14155550123');
  });

  it('returns null for invalid input', () => {
    expect(toE164('not-a-number')).toBeNull();
    expect(toE164('')).toBeNull();
  });

  it('detects country from an E.164 number', () => {
    expect(countryFor('+14155550123')).toBe('US');
  });
});
