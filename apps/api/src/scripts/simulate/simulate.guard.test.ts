import { describe, expect, it } from 'vitest';
import { assertLocal } from './simulate.guard';

describe('simulator guard', () => {
  it('refuses anything that is not this machine', () => {
    expect(() => assertLocal('http://localhost:3001', 'API')).not.toThrow();
    expect(() => assertLocal('postgres://trace:trace@127.0.0.1:5433/trace', 'DB')).not.toThrow();
    expect(() => assertLocal('https://api-production.up.railway.app', 'API')).toThrow(/this machine/);
    expect(() => assertLocal('http://localhost.example.com', 'API')).toThrow();
  });
});
