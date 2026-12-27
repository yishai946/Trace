import { describe, expect, it } from 'vitest';
import { secureApiTarget } from '.';

describe('secureApiTarget', () => {
  it('accepts an https address', () => {
    expect(secureApiTarget('https://trace.up.railway.app')).toBe('https://trace.up.railway.app');
  });

  it('accepts a loopback http address, for trying the build on one machine', () => {
    expect(secureApiTarget('http://127.0.0.1:3001')).toBe('http://127.0.0.1:3001');
    expect(secureApiTarget('http://localhost:3001')).toBe('http://localhost:3001');
  });

  it('refuses http to any other host', () => {
    expect(() => secureApiTarget('http://trace.up.railway.app')).toThrow(/https only/);
    expect(() => secureApiTarget('http://192.168.1.20:3001')).toThrow(/https only/);
  });

  it('refuses a value that is not an address', () => {
    expect(() => secureApiTarget('trace.up.railway.app')).toThrow(/not an address/);
  });
});
