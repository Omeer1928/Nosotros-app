import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { size?: number; color: string; fill?: string };
const base = (size: number, color: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: color,
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export const IconHome = ({ size = 22, color }: P) => (
  <Svg {...base(size, color)}><Path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></Svg>
);
export const IconCalendar = ({ size = 22, color }: P) => (
  <Svg {...base(size, color)}><Rect x={3} y={5} width={18} height={16} rx={3} /><Path d="M8 3v4M16 3v4M3 10h18" /></Svg>
);
export const IconImage = ({ size = 22, color }: P) => (
  <Svg {...base(size, color)}><Rect x={3} y={4} width={18} height={16} rx={3} /><Circle cx={9} cy={10} r={2} /><Path d="m21 16-5-5-9 9" /></Svg>
);
export const IconUser = ({ size = 22, color }: P) => (
  <Svg {...base(size, color)}><Circle cx={12} cy={8} r={4} /><Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></Svg>
);
export const IconPlus = ({ size = 22, color }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.2}><Path d="M12 5v14M5 12h14" /></Svg>
);
export const IconBell = ({ size = 20, color }: P) => (
  <Svg {...base(size, color)}><Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><Path d="M10 20a2 2 0 0 0 4 0" /></Svg>
);
export const IconHeart = ({ size = 20, color, fill }: P) => (
  <Svg {...base(size, color)} fill={fill ?? 'none'}><Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></Svg>
);
export const IconCheck = ({ size = 18, color }: P) => (
  <Svg {...base(size, color)} strokeWidth={2.4}><Path d="m5 12 5 5 9-10" /></Svg>
);
export const IconPin = ({ size = 18, color }: P) => (
  <Svg {...base(size, color)}><Path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" /><Circle cx={12} cy={10} r={2} /></Svg>
);
export const IconClock = ({ size = 18, color }: P) => (
  <Svg {...base(size, color)}><Circle cx={12} cy={12} r={9} /><Path d="M12 7v5l3 2" /></Svg>
);
export const IconBulb = ({ size = 22, color }: P) => (
  <Svg {...base(size, color)}><Path d="M9 18h6M10 21h4" /><Path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></Svg>
);
export const IconBack = ({ size = 20, color }: P) => (
  <Svg {...base(size, color)} strokeWidth={2}><Path d="m15 6-6 6 6 6" /></Svg>
);
export const IconChevron = ({ size = 16, color }: P) => (
  <Svg {...base(size, color)} strokeWidth={2}><Path d="m9 6 6 6-6 6" /></Svg>
);
export const IconClose = ({ size = 18, color }: P) => (
  <Svg {...base(size, color)} strokeWidth={2}><Path d="M6 6l12 12M18 6 6 18" /></Svg>
);
export const IconLock = ({ size = 17, color }: P) => (
  <Svg {...base(size, color)}><Rect x={5} y={11} width={14} height={10} rx={2} /><Path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>
);
export const IconMoon = ({ size = 17, color }: P) => (
  <Svg {...base(size, color)}><Path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></Svg>
);
export const IconUnlink = ({ size = 17, color }: P) => (
  <Svg {...base(size, color)}><Path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><Path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /><Path d="M4 4l16 16" /></Svg>
);
export const IconFingerprint = ({ size = 30, color }: P) => (
  <Svg {...base(size, color)} strokeWidth={1.6}>
    <Path d="M6.5 9.5a5.5 5.5 0 0 1 11 0v2" />
    <Path d="M9 20c1-2 1.5-4.5 1.5-8.5a1.5 1.5 0 0 1 3 0c0 3-.3 5.5-1 7.5" />
    <Path d="M15.5 19.5c.6-1.8 1-4 1-6.5" />
    <Path d="M6.5 13c0 2.5-.5 4.5-1.5 6" />
    <Path d="M4 7.5A8.5 8.5 0 0 1 20 7.5" />
  </Svg>
);
export const IconDelete = ({ size = 26, color }: P) => (
  <Svg {...base(size, color)}><Path d="M9 5h11v14H9l-6-7z" /><Path d="m12 9 5 6M17 9l-5 6" /></Svg>
);
export const IconSend = ({ size = 20, color }: P) => (
  <Svg {...base(size, color)} strokeWidth={2}><Path d="M4 12 20 4l-6 16-3-7z" /></Svg>
);
export const IconCamera = ({ size = 16, color }: P) => (
  <Svg {...base(size, color)} strokeWidth={2}><Path d="M4 8h3l2-3h6l2 3h3v11H4z" /><Circle cx={12} cy={13} r={3.5} /></Svg>
);
