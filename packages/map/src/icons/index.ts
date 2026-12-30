import { size, themes, type ThemeId } from '@trace/design';

/** Map symbols drawn as SVG from the theme's tokens (Trace Console MapSymbols). Rendered at 2x for sharp edges. */
export const MAP_ICON_NAMES = [
  'lkp',
  'lkp-past',
  'sighting',
  'suggest',
  'rally',
  'report',
  'hazard',
  'located',
] as const;
export type MapIconName = (typeof MAP_ICON_NAMES)[number];

export const ICON_PIXEL_RATIO = 2;

export interface MapIcon {
  svg: string;
  /** CSS pixels; the image is rendered at `ICON_PIXEL_RATIO` times this size. */
  size: number;
}

export const iconId = (themeId: ThemeId, name: MapIconName) => `trace-${name}-${themeId}`;

const svg = (size: number, body: string) => {
  const px = size * ICON_PIXEL_RATIO;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${size} ${size}">${body}</svg>`;
};

export function mapIcons(themeId: ThemeId): Record<string, MapIcon> {
  const c = themes[themeId].color;
  const icons: Record<MapIconName, MapIcon> = {
    lkp: {
      size: 30,
      svg: svg(
        30,
        `<g fill="none" stroke="${c.mapHalo}" stroke-width="4" stroke-linecap="round"><circle cx="15" cy="15" r="8"/>` +
          `<path d="M15 2v8M15 20v8M2 15h8M20 15h8"/></g>` +
          `<g fill="none" stroke="${c.ink}" stroke-width="1.5" stroke-linecap="round"><circle cx="15" cy="15" r="8"/>` +
          `<path d="M15 2v8M15 20v8M2 15h8M20 15h8"/></g>`,
      ),
    },
    // An earlier last-seen point: a dashed clock face, so it reads as "back then" by its shape and not only its muted
    // color. The image is a full touch target around the smaller drawing, so it is easy to click.
    'lkp-past': {
      size: size.touchTarget,
      svg: svg(
        size.touchTarget,
        `<g transform="translate(${size.touchTarget / 2} ${size.touchTarget / 2})" fill="none">` +
          `<circle r="9" fill="${c.surface}" stroke="${c.mapHalo}" stroke-width="5"/>` +
          `<circle r="9" stroke="${c.inkMuted}" stroke-width="2" stroke-dasharray="4 1.65"/>` +
          `<path d="M0-5V0h4" stroke="${c.inkMuted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`,
      ),
    },
    sighting: {
      size: 18,
      svg: svg(
        18,
        `<path d="M9 2l7 7-7 7-7-7z" fill="${c.surface}" stroke="${c.mapHalo}" stroke-width="3.3"/>` +
          `<path d="M9 2l7 7-7 7-7-7z" fill="${c.surface}" stroke="${c.ink}" stroke-width="1.3"/>`,
      ),
    },
    // The dashed ring around a sighting TRACE suggests as the new LKP.
    suggest: {
      size: 26,
      svg: svg(
        26,
        `<circle cx="13" cy="13" r="10.5" fill="none" stroke="${c.accent}" stroke-width="1.2" stroke-dasharray="3 2"/>`,
      ),
    },
    rally: {
      size: 24,
      svg: svg(
        24,
        `<circle cx="12" cy="12" r="9" fill="${c.surface}" stroke="${c.mapHalo}" stroke-width="3.5"/>` +
          `<circle cx="12" cy="12" r="9" fill="${c.surface}" stroke="${c.success}" stroke-width="1.5"/>` +
          `<path d="M10 16V7h6l-1.5 2.5L16 12h-6" fill="${c.success}" stroke="${c.success}" stroke-linejoin="round"/>`,
      ),
    },
    report: {
      size: 16,
      svg: svg(
        16,
        `<rect x="3" y="3" width="10" height="10" rx="1.5" fill="${c.surface}" stroke="${c.mapHalo}" stroke-width="3.3"/>` +
          `<rect x="3" y="3" width="10" height="10" rx="1.5" fill="${c.surface}" stroke="${c.ink}" stroke-width="1.3"/>`,
      ),
    },
    hazard: {
      size: 18,
      svg: svg(
        18,
        `<path d="M9 2.5l7 12H2z" fill="${c.surface}" stroke="${c.mapHalo}" stroke-width="3.4" stroke-linejoin="round"/>` +
          `<path d="M9 2.5l7 12H2z" fill="${c.surface}" stroke="${c.warning}" stroke-width="1.4" stroke-linejoin="round"/>`,
      ),
    },
    // The missing person was located (decision 18, wireframe Cd10): an accent ring around a filled dot.
    located: {
      size: 34,
      svg: svg(
        34,
        `<circle cx="17" cy="17" r="15" fill="none" stroke="${c.accent}" stroke-width="2"/>` +
          `<circle cx="17" cy="17" r="8" fill="${c.ink}" stroke="${c.mapHalo}" stroke-width="2"/>`,
      ),
    },
  };
  return Object.fromEntries(MAP_ICON_NAMES.map((name) => [iconId(themeId, name), icons[name]]));
}
