import { createCommander } from '../auth';
import { runCreateAccount } from './accountCli';

// Creates a commander account (UC-C01 precondition): there is no public sign-up.
// pnpm --filter @trace/api auth:create-commander
await runCreateAccount('commander', createCommander);
