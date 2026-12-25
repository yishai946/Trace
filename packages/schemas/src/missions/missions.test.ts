import { describe, expect, it } from 'vitest';
import {
  CreateMissionBody,
  EndMissionLocatedBody,
  StopMissionBody,
  UpdateMissionDetailsBody,
  UpdateRallyPointBody,
} from '.';

const rallyPoint = { type: 'Point', coordinates: [35.13, 31.78] } as const;
const lkp = { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' };

describe('CreateMissionBody', () => {
  it('requires a name, a rally point and an LKP', () => {
    expect(CreateMissionBody.safeParse({ name: 'מסע 0412', rallyPoint, lkp }).success).toBe(true);
    expect(CreateMissionBody.safeParse({ name: '  ', rallyPoint, lkp }).success).toBe(false);
    expect(CreateMissionBody.safeParse({ name: 'מסע 0412', lkp }).success).toBe(false);
    expect(CreateMissionBody.safeParse({ name: 'מסע 0412', rallyPoint }).success).toBe(false);
  });

  it('fills missing-person fields with null and turns blank text into null', () => {
    const body = CreateMissionBody.parse({
      name: 'מסע',
      rallyPoint,
      lkp,
      missingPerson: { name: ' נועם ', description: ' ' },
    });
    expect(body.missingPerson).toEqual({
      name: 'נועם',
      age: null,
      disappearedAt: null,
      description: null,
      additionalInfo: null,
      profile: {
        lpbCategory: null,
        terrainType: null,
        experience: null,
        mobility: null,
        destination: null,
        travelDirection: null,
      },
    });
  });

  it('accepts a behavioural profile and refuses a category the book does not have (UC-C21)', () => {
    const create = (profile: object) =>
      CreateMissionBody.safeParse({ name: 'מסע', rallyPoint, lkp, missingPerson: { profile } });
    const ok = create({ lpbCategory: 'hiker', terrainType: 'dry-mountain', experience: 'some', travelDirection: 'ne' });
    expect(ok.success).toBe(true);
    expect(create({ lpbCategory: 'not-a-category' }).success).toBe(false);
    expect(create({ terrainType: 'swamp' }).success).toBe(false);
    expect(create({ travelDirection: 'up' }).success).toBe(false);
    expect(create({ destination: 'x'.repeat(201) }).success).toBe(false);
    expect(create({ lpbCategory: null }).success).toBe(true);
  });

  it('refuses a disappearance time in the future, when creating and when editing', () => {
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const past = new Date(Date.now() - 3_600_000).toISOString();
    const create = (disappearedAt: string) =>
      CreateMissionBody.safeParse({ name: 'מסע', rallyPoint, lkp, missingPerson: { disappearedAt } }).success;
    const edit = (disappearedAt: string) =>
      UpdateMissionDetailsBody.safeParse({ name: 'מסע', missingPerson: { disappearedAt } }).success;

    expect([create(future), edit(future)]).toEqual([false, false]);
    expect([create(past), edit(past)]).toEqual([true, true]);
  });

  it('refuses a last-seen time in the future', () => {
    const future = new Date(Date.now() + 3_600_000).toISOString();
    expect(CreateMissionBody.safeParse({ name: 'מסע', rallyPoint, lkp: { ...lkp, observedAt: future } }).success).toBe(
      false,
    );
  });

  it('accepts an LKP with its observation time', () => {
    expect(CreateMissionBody.parse({ name: 'מסע', rallyPoint, lkp }).lkp).toEqual(lkp);
  });

  it('rejects an impossible age', () => {
    expect(CreateMissionBody.safeParse({ name: 'מסע', rallyPoint, lkp, missingPerson: { age: -3 } }).success).toBe(
      false,
    );
  });
});

describe('UpdateRallyPointBody', () => {
  it('accepts a point', () => {
    expect(UpdateRallyPointBody.parse({ rallyPoint })).toEqual({ rallyPoint });
  });

  it.each([
    ['a missing point', {}],
    ['a latitude above 90', { rallyPoint: { type: 'Point', coordinates: [35, 91] } }],
    ['a latitude below -90', { rallyPoint: { type: 'Point', coordinates: [35, -91] } }],
    ['a longitude above 180', { rallyPoint: { type: 'Point', coordinates: [181, 31] } }],
    ['a longitude below -180', { rallyPoint: { type: 'Point', coordinates: [-181, 31] } }],
    ['a polygon', { rallyPoint: { type: 'Polygon', coordinates: [[[0, 0]]] } }],
    ['one coordinate', { rallyPoint: { type: 'Point', coordinates: [35] } }],
    ['three coordinates', { rallyPoint: { type: 'Point', coordinates: [35, 31, 5] } }],
    ['text coordinates', { rallyPoint: { type: 'Point', coordinates: ['35', '31'] } }],
  ])('rejects %s', (_name, body) => {
    expect(UpdateRallyPointBody.safeParse(body).success).toBe(false);
  });
});

describe('UpdateMissionDetailsBody', () => {
  it('requires a mission name and the missing-person details', () => {
    const empty = UpdateMissionDetailsBody.safeParse({});
    expect(empty.success).toBe(false);
    expect(empty.error?.issues.map((issue) => issue.path[0])).toEqual(
      expect.arrayContaining(['name', 'missingPerson']),
    );
    const blank = UpdateMissionDetailsBody.safeParse({ name: '  ', missingPerson: {} });
    expect(blank.success).toBe(false);
    expect(blank.error?.issues.map((issue) => issue.path[0])).toContain('name');
  });

  it('clears blank and missing fields', () => {
    expect(
      UpdateMissionDetailsBody.parse({ name: ' מסע 0412 ', missingPerson: { name: ' ', description: 'מעיל חום' } }),
    ).toEqual({
      name: 'מסע 0412',
      missingPerson: {
        name: null,
        age: null,
        disappearedAt: null,
        description: 'מעיל חום',
        additionalInfo: null,
        profile: expect.objectContaining({ lpbCategory: null, destination: null }),
      },
      notifySearchers: false,
    });
  });

  it('does not notify the searchers unless the commander says so', () => {
    const body = (notifySearchers?: unknown) =>
      UpdateMissionDetailsBody.safeParse({ name: 'מסע', missingPerson: {}, notifySearchers });
    expect(body().data?.notifySearchers).toBe(false);
    expect(body(true).data?.notifySearchers).toBe(true);
    expect(body('yes').success).toBe(false);
    expect(body(1).success).toBe(false);
  });

  it('rejects an impossible age or a time without an offset', () => {
    const body = (missingPerson: object) => UpdateMissionDetailsBody.safeParse({ name: 'מסע', missingPerson }).success;
    expect(body({ age: 131 })).toBe(false);
    expect(body({ age: -1 })).toBe(false);
    expect(body({ age: 1.5 })).toBe(false);
    expect(body({ disappearedAt: '2026-10-03T11:20:00' })).toBe(false);
  });
});

describe('EndMissionLocatedBody', () => {
  const body = { position: { type: 'Point', coordinates: [35.14, 31.77] }, locatedAt: '2026-10-03T16:40:00+03:00' };

  it('requires where and when the missing person was found', () => {
    expect(EndMissionLocatedBody.safeParse(body).success).toBe(true);
    expect(EndMissionLocatedBody.safeParse({ locatedAt: body.locatedAt }).success).toBe(false);
    expect(EndMissionLocatedBody.safeParse({ position: body.position }).success).toBe(false);
  });

  it('keeps the note optional and turns a blank one into null', () => {
    expect(EndMissionLocatedBody.parse(body).note).toBeNull();
    expect(EndMissionLocatedBody.parse({ ...body, note: '  ' }).note).toBeNull();
    expect(EndMissionLocatedBody.parse({ ...body, note: ' נמצא בריא ' }).note).toBe('נמצא בריא');
  });
});

describe('StopMissionBody', () => {
  it('requires a reason from the list', () => {
    expect(StopMissionBody.safeParse({ reason: 'weather' }).success).toBe(true);
    expect(StopMissionBody.safeParse({}).success).toBe(false);
    expect(StopMissionBody.safeParse({ reason: 'because' }).success).toBe(false);
  });

  it('keeps the note optional and turns a blank one into null', () => {
    expect(StopMissionBody.parse({ reason: 'other' }).note).toBeNull();
    expect(StopMissionBody.parse({ reason: 'other', note: '  ' }).note).toBeNull();
    expect(StopMissionBody.parse({ reason: 'other', note: ' החלטת מפקד ' }).note).toBe('החלטת מפקד');
  });
});
