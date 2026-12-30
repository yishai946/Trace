import { routes } from '../routes';

const forms: readonly string[] = [routes.report, routes.sighting, routes.reportEdit];

/**
 * The way to SOS from the screen at `pathname`. Over a report form it is a screen of its own on top: the SOS tab would
 * put the mission screens above the form, and "back" would not return to it (#1239).
 */
export const sosFrom = (pathname: string) => (forms.includes(pathname) ? routes.sosOverForm : routes.sos);

/** The SOS screen is in front, in the tab or over a form. */
export const isSosPath = (pathname: string) => pathname === routes.sos || pathname === routes.sosOverForm;
