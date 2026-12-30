// Writes the VM's .env from a GitHub environment's secrets and variables (ENV_SECRETS and ENV_VARS, their JSON forms).
//   node .github/scripts/renderEnv/index.mjs > app.env
// Only the names listed in deploy/.env.example are copied: the secrets context also holds repository secrets (the APK
// keystore, the board token) that must never reach the VM. Errors name keys only, never values.
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const REQUIRED = [
  'APP_DOMAIN',
  'POSTGRES_PASSWORD',
  'AUTH_SECRET',
  'BUCKET_ENDPOINT',
  'BUCKET_NAME',
  'BUCKET_ACCESS_KEY_ID',
  'BUCKET_SECRET_ACCESS_KEY',
];
/** Anything else is single-quoted, so Compose does not expand a `$` in a value. */
const UNQUOTED = /^[A-Za-z0-9_./:@,+=%{}*-]*$/;

/** The setting names of an example file, commented out ones included. */
export const settingNames = (example) => [...example.matchAll(/^(?:# )?([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]);

function formatValue(name, value) {
  if (/[\r\n]/.test(value)) throw new Error(`${name} contains a line break; store it on one line`);
  if (UNQUOTED.test(value)) return value;
  if (value.includes("'")) throw new Error(`${name} contains a single quote, which a dotenv value cannot hold`);
  return `'${value}'`;
}

/** The .env content for the listed names that have a value. */
export function renderEnv(names, settings) {
  const missing = REQUIRED.filter((name) => !settings[name]);
  if (missing.length > 0) throw new Error(`the environment is missing ${missing.join(', ')}`);
  // It is written into DATABASE_URL, where other characters would change the address.
  if (!/^[A-Za-z0-9]+$/.test(settings.POSTGRES_PASSWORD)) {
    throw new Error('POSTGRES_PASSWORD may hold letters and digits only');
  }
  return names
    .filter((name) => settings[name])
    .map((name) => `${name}=${formatValue(name, settings[name])}\n`)
    .join('');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const example = readFileSync(new URL('../../../deploy/.env.example', import.meta.url), 'utf8');
  const settings = {
    ...JSON.parse(process.env.ENV_VARS || '{}'),
    ...JSON.parse(process.env.ENV_SECRETS || '{}'),
  };
  process.stdout.write(renderEnv(settingNames(example), settings));
}
