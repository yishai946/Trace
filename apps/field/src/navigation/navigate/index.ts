import type { Href, ImperativeRouter } from 'expo-router';
import { routes } from '../routes';

type PushRouter = Pick<ImperativeRouter, 'push'>;
type BackRouter = Pick<ImperativeRouter, 'back' | 'replace' | 'canGoBack'>;

/**
 * Opens a screen on top of the current one. The screen is kept singular in the stack, so a double tap (or opening
 * it again from elsewhere) does not stack a second copy and the history stays bounded.
 */
export function openScreen(router: PushRouter, href: Href): void {
  router.push(href, { dangerouslySingular: true });
}

/** Closes the screen: back where it came from, or to `fallback` when it was opened directly from a link. */
export function goBackOr(router: BackRouter, fallback: Href): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

/**
 * Shows the mission map: back to the mission screens when they are already in the stack, otherwise in place of this
 * screen. A second copy of them would run the live connection twice, and leave a blank screen on signing out (#1294).
 */
export function openMission(router: Pick<ImperativeRouter, 'dismissTo'>): void {
  router.dismissTo(routes.map);
}
