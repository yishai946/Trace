import { createAdmin } from '../auth';
import { runCreateAccount } from './accountCli';

// Creates an admin account (מנהל כוח, decision 118): only here, never by a route and never by upgrading a commander.
// pnpm --filter @trace/api auth:create-admin
await runCreateAccount('admin', createAdmin);
