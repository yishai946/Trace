import { size as sizes, stroke } from '@trace/design';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Line icons drawn in the Trace Wireframes; the design system has no icon library yet. */
const icons = {
  mission: (
    <>
      <Circle cx={6} cy={18} r={2} />
      <Circle cx={18} cy={6} r={2} />
      <Path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6" />
    </>
  ),
  reports: (
    <>
      <Path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      <Circle cx={12} cy={10} r={2.5} />
    </>
  ),
  messages: <Path d="M4 5h16v11H9l-5 4z" />,
  sos: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v6M12 16h.01" />
    </>
  ),
  more: (
    <>
      <Circle cx={5} cy={12} r={1.2} />
      <Circle cx={12} cy={12} r={1.2} />
      <Circle cx={19} cy={12} r={1.2} />
    </>
  ),
  /** Back in a right-to-left screen: the chevron points to the start. */
  back: <Path d="M9 5l7 7-7 7" />,
  person: (
    <>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  history: <Path d="M4 12a8 8 0 1 0 2.5-5.8L4 8M4 4v4h4M12 8v4l3 2" />,
  download: <Path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  leave: <Path d="M14 4H5v16h9M10 12h11M18 8l4 4-4 4" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  check: <Path d="m5 12 5 5 9-10" />,
  alert: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v6M12 16h.01" />
    </>
  ),
  bell: <Path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" />,
  close: <Path d="M6 6l12 12M18 6 6 18" />,
  camera: (
    <>
      <Path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <Circle cx={12} cy={13} r={3.5} />
    </>
  ),
  hazard: (
    <>
      <Path d="M12 3l10 18H2z" />
      <Path d="M12 10v5M12 18h.01" />
    </>
  ),
  lock: (
    <>
      <Rect x={5} y={11} width={14} height={9} rx={2} />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  flag: <Path d="M6 21V4M6 4h11l-2.5 4L17 12H6" />,
  wifiOff: <Path d="M2 8a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 20h.01M3 3l18 18" />,
  list: <Path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  map: <Path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />,
  sighting: <Path d="M12 3l9 9-9 9-9-9z" />,
  locate: (
    <>
      <Circle cx={12} cy={12} r={6} />
      <Path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </>
  ),
  info: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 11v5M12 8h.01" />
    </>
  ),
  send: <Path d="m3 11 18-8-8 18-2-8z" />,
  pause: <Path d="M8 5v14M16 5v14" />,
  stop: <Path d="M6 6h12v12H6z" />,
  play: <Path d="M7 5l12 7-12 7z" />,
  arrowUp: <Path d="M12 20V4M5 11l7-7 7 7" />,
  turnLeft: <Path d="M18 20v-8a4 4 0 0 0-4-4H6M11 3 6 8l5 5" />,
  turnRight: <Path d="M6 20v-8a4 4 0 0 1 4-4h8M13 3l5 5-5 5" />,
  turnBack: <Path d="M12 20V10M7 15l5 5 5-5M12 10a5 5 0 0 0-5-5" />,
  battery: <Path d="M3 8h15v8H3zM21 11v2M6 11v2" />,
  phone: <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  qr: <Path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 20h-3M20 14v3" />,
  back: <Path d="M9 5l7 7-7 7" />,
  history: <Path d="M4 12a8 8 0 1 0 2.5-5.8L4 8M4 4v4h4M12 8v4l3 2" />,
  person: (
    <>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
} as const;

export type IconName = keyof typeof icons;

/** Decorative: the label next to it, or the button's accessibility label, names the action. */
export function Icon({
  name,
  color,
  large = false,
  size: sizeOverride,
}: {
  name: IconName;
  color: string;
  large?: boolean;
  /** Overrides the 16px and 20px sizes, e.g. the 12px check of a done step. */
  size?: number;
}) {
  const size = sizeOverride ?? (large ? sizes.iconLg : sizes.iconSm);
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === 'more' ? color : 'none'}
      stroke={color}
      strokeWidth={stroke.strokeIcon}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      {icons[name]}
    </Svg>
  );
}
