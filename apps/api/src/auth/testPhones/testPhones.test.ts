import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { verifications } from '../../db/schema';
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

  it('still limits wrong attempts and expires the code', async () => {
    await requestOtp(ctx, TEST_PHONE);
    for (let i = 0; i < 3; i++) await verifyOtp(ctx, TEST_PHONE, '000000');
    expect((await verifyOtp(ctx, TEST_PHONE, '424242')).statusCode).toBe(403);

    await resetDb(ctx.db);
    await requestOtp(ctx, TEST_PHONE);
    await ctx.db
      .update(verifications)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(verifications.identifier, TEST_PHONE));
    expect((await verifyOtp(ctx, TEST_PHONE, '424242')).statusCode).toBe(400);
  });

  it('keeps the fixed code after asking again', async () => {
    await requestOtp(ctx, TEST_PHONE);
    await requestOtp(ctx, TEST_PHONE);
    expect((await verifyOtp(ctx, TEST_PHONE, '424242')).statusCode).toBe(200);
  });
});

describe('test phones in production', () => {
  it('sign in without an SMS provider', async () => {
    const prod = await createTestApp({
      NODE_ENV: 'production',
      API_URL: 'https://api.example.com',
      WEB_ORIGIN: 'https://command.example.com',
      AUTH_SECRET: 'x'.repeat(32),
      BUCKET_ENDPOINT: 'https://b.example.com',
      BUCKET_NAME: 'b',
      BUCKET_ACCESS_KEY_ID: 'k',
      BUCKET_SECRET_ACCESS_KEY: 's',
      TEST_PHONES: TEST_PHONE,
      TEST_OTP_CODE: '424242',
    });
    try {
      expect((await requestOtp(prod, TEST_PHONE)).statusCode).toBe(200);
      expect((await verifyOtp(prod, TEST_PHONE, '424242')).statusCode).toBe(200);
    } finally {
      await prod.close();
    }
  });
});
