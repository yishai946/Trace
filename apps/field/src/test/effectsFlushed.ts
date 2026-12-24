/**
 * Lets React run the effects of the last commit. react-native-web gives a button its new press handler in an effect, so
 * a click in the same turn as the commit that enabled it is dropped (#201, #741). React schedules effects with
 * `setImmediate` here, and those run in order.
 */
export const effectsFlushed = () => new Promise<void>((resolve) => setImmediate(resolve));
