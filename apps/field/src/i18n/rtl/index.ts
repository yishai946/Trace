export { LRI, PDI, fixText, isolate, ltr } from '@trace/domain';

/**
 * On Android and iOS the app is forced right to left by the expo-localization plugin (`forcesRTL` in app.json).
 * The web build has no such switch, so the root layout marks the document itself.
 */
export function applyDocumentDirection(doc: Document): void {
  doc.documentElement.dir = 'rtl';
  doc.documentElement.lang = 'he';
}
