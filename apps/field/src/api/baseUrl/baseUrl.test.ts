import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from '.';

describe('resolveApiBaseUrl', () => {
  it('takes an https address in every build', () => {
    expect(resolveApiBaseUrl('https://trace.up.railway.app', false)).toBe('https://trace.up.railway.app');
    expect(resolveApiBaseUrl(' https://trace.up.railway.app ', true)).toBe('https://trace.up.railway.app');
  });

  it('refuses an http address in a release build', () => {
    expect(resolveApiBaseUrl('http://trace.up.railway.app', false)).toBeUndefined();
    expect(resolveApiBaseUrl('http://192.168.1.20:3001', false)).toBeUndefined();
  });

  it('keeps http to a computer on the network in development', () => {
    expect(resolveApiBaseUrl('http://192.168.1.20:3001', true)).toBe('http://192.168.1.20:3001');
    expect(resolveApiBaseUrl('http://10.0.2.2:3001', true)).toBe('http://10.0.2.2:3001');
  });

  it('refuses http to a named host even in development', () => {
    expect(resolveApiBaseUrl('http://trace.up.railway.app', true)).toBeUndefined();
  });

  it('is undefined when unset, blank or not an address', () => {
    expect(resolveApiBaseUrl(undefined, true)).toBeUndefined();
    expect(resolveApiBaseUrl('  ', true)).toBeUndefined();
    expect(resolveApiBaseUrl('trace.up.railway.app', true)).toBeUndefined();
  });
});
