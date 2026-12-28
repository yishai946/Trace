import { runResetPassword } from './accountCli';

// Gives a commander or an admin a new password when they forgot theirs: there is no email reset.
// pnpm --filter @trace/api auth:reset-password
await runResetPassword();
