import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { renderEnv, settingNames } from './index.mjs';

const names = settingNames(readFileSync(new URL('../../../deploy/.env.example', import.meta.url), 'utf8'));
const settings = {
  APP_DOMAIN: 'trace.example.org',
  POSTGRES_PASSWORD: 'abc123',
  AUTH_SECRET: 'x'.repeat(32),
  BUCKET_ENDPOINT: 'https://s3.example.org',
  BUCKET_NAME: 'photos',
  BUCKET_ACCESS_KEY_ID: 'key',
  BUCKET_SECRET_ACCESS_KEY: 'secret',
};

describe('renderEnv', () => {
  it('lists the optional names too', () => {
    assert.ok(names.includes('APP_DOMAIN'));
    assert.ok(names.includes('LOKI_TOKEN'));
  });

  it('copies only the listed names, so other repository secrets stay in GitHub', () => {
    const out = renderEnv(names, { ...settings, ANDROID_KEYSTORE_PASSWORD: 'no', SSH_KEY: 'no', LOG_LEVEL: 'debug' });
    assert.match(out, /^LOG_LEVEL=debug$/m);
    assert.doesNotMatch(out, /ANDROID|SSH_KEY/);
  });

  it('quotes a value that Compose would expand', () => {
    assert.match(renderEnv(names, { ...settings, BUCKET_SECRET_ACCESS_KEY: 'a$b' }), /SECRET_ACCESS_KEY='a\$b'$/m);
  });

  it('names a missing setting, and refuses values that would break the file or the database address', () => {
    assert.throws(() => renderEnv(names, { ...settings, AUTH_SECRET: '' }), /missing AUTH_SECRET/);
    assert.throws(() => renderEnv(names, { ...settings, POSTGRES_PASSWORD: 'a@b' }), /letters and digits/);
    assert.throws(() => renderEnv(names, { ...settings, LOG_LEVEL: 'a\nb' }), /line break/);
  });
});
