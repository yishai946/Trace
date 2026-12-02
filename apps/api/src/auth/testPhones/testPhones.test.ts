import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, requestOtp, resetDb, verifyOtp, type TestContext } from '../../testing';

const TEST_PHONE = '+972500000001';
const OTHER_PHONE = '+972500000002';

describe('test phones', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp({ TEST_PHONES: TEST_PHONE, TEST_OTP_CODE: '424242' });
  });
  beforeEach(() => resetDb(ctx.db));
  afterAll(() => ctx.close());

  it('signs a test phone in with the fixed code and sends nothing', async () => {
    expect((await requestOtp(ctx, TEST_PHONE)).statusCode).toBe(200);
    expect(ctx.sentCodes.has(TEST_PHONE)).toBe(false);
    expect((await verifyOtp(ctx, TEST_PHONE, '000000')).statusCode).toBe(400);
    expect((await verifyOtp(ctx, TEST_PHONE, '424242')).statusCode).toBe(200);
  });

  it('keeps a real code for any other phone', async () => {
    await requestOtp(ctx, OTHER_PHONE);
    expect(ctx.sentCodes.get(OTHER_PHONE)).toBeDefined();
    expect((await verifyOtp(ctx, OTHER_PHONE, '424242')).statusCode).toBe(400);
  });
});
