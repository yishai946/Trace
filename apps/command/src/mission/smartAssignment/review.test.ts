import type { Participant } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { participants, polygonA, polygonB } from '../fixtures';
import { aloneOnSteep } from './review';

const [, michal] = participants as [Participant, Participant];
const waiting: Participant = { ...michal, status: 'available', polygonId: null, fieldProfile: null };
const steep = [{ polygonId: polygonB.id, slope: { meanDeg: 25, maxDeg: 40 }, landCover: null }];

describe('aloneOnSteep', () => {
  it('names an inexperienced searcher the choices leave alone on steep ground', () => {
    const choices = new Map([[waiting.id, polygonB.id]]);
    expect(aloneOnSteep([waiting], choices, steep)).toEqual(new Set([waiting.id]));
    expect(aloneOnSteep([waiting], new Map([[waiting.id, polygonA.id]]), steep).size).toBe(0);
    const company = { ...waiting, id: 'other' };
    expect(aloneOnSteep([waiting, company], new Map([...choices, ['other', polygonB.id]]), steep).size).toBe(0);
  });
});
