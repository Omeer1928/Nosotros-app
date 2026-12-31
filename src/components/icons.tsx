import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 22, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

export const IconHome = (p: P) => <Svg {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></Svg>;
export const IconCalendar = (p: P) => <Svg {...p}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></Svg>;
export const IconImage = (p: P) => <Svg {...p}><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></Svg>;
export const IconUser = (p: P) => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></Svg>;
export const IconPlus = (p: P) => <Svg strokeWidth={2.2} {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const IconBell = (p: P) => <Svg size={20} {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></Svg>;
export const IconHeart = ({ filled, ...p }: P & { filled?: boolean }) => (
  <Svg size={20} fill={filled ? 'currentColor' : 'none'} {...p}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></Svg>
);
export const IconCheck = (p: P) => <Svg size={18} strokeWidth={2.4} {...p}><path d="m5 12 5 5 9-10" /></Svg>;
export const IconPin = (p: P) => <Svg size={18} {...p}><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></Svg>;
export const IconClock = (p: P) => <Svg size={18} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>;
export const IconBulb = (p: P) => <Svg {...p}><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></Svg>;
export const IconBack = (p: P) => <Svg size={20} strokeWidth={2} {...p}><path d="m15 6-6 6 6 6" /></Svg>;
export const IconChevron = (p: P) => <Svg size={16} strokeWidth={2} {...p}><path d="m9 6 6 6-6 6" /></Svg>;
export const IconClose = (p: P) => <Svg size={18} strokeWidth={2} {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>;
export const IconLock = (p: P) => <Svg size={17} {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>;
export const IconMoon = (p: P) => <Svg size={17} {...p}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></Svg>;
export const IconUnlink = (p: P) => <Svg size={17} {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /><path d="M4 4l16 16" /></Svg>;
export const IconLogout = (p: P) => <Svg size={17} {...p}><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l-5-5 5-5M5 12h11" /></Svg>;
export const IconFingerprint = (p: P) => (
  <Svg size={28} strokeWidth={1.6} {...p}>
    <path d="M6.5 9.5a5.5 5.5 0 0 1 11 0v2" />
    <path d="M9 20c1-2 1.5-4.5 1.5-8.5a1.5 1.5 0 0 1 3 0c0 3-.3 5.5-1 7.5" />
    <path d="M15.5 19.5c.6-1.8 1-4 1-6.5" />
    <path d="M6.5 13c0 2.5-.5 4.5-1.5 6" />
    <path d="M4 7.5A8.5 8.5 0 0 1 20 7.5" />
  </Svg>
);
export const IconDelete = (p: P) => <Svg size={26} {...p}><path d="M9 5h11v14H9l-6-7z" /><path d="m12 9 5 6M17 9l-5 6" /></Svg>;
export const IconSend = (p: P) => <Svg size={20} strokeWidth={2} {...p}><path d="M4 12 20 4l-6 16-3-7z" /></Svg>;
export const IconCamera = (p: P) => <Svg size={16} strokeWidth={2} {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Svg>;
export const IconMap = (p: P) => <Svg size={20} {...p}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></Svg>;
export const IconShare = (p: P) => <Svg size={18} {...p}><path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></Svg>;
export const IconDownload = (p: P) => <Svg size={18} {...p}><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 20h14" /></Svg>;
export const IconFork = (p: P) => <Svg {...p}><path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v6a2 2 0 0 1-2 2M7 3v6" /><path d="M17 21V3c-2 1.5-3 4-3 7s1 4 3 4" /></Svg>;
export const IconTree = (p: P) => <Svg {...p}><path d="M12 21v-5" /><path d="M12 3 6 11h3l-4 5h14l-4-5h3z" /></Svg>;
export const IconBag = (p: P) => <Svg {...p}><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></Svg>;
export const IconPlane = (p: P) => <Svg {...p}><path d="M2.5 13.5 21 6.5l-4 13-4.5-5-5 2.5 1-4z" /><path d="m12.5 14.5 3.5-5" /></Svg>;
export const IconStar = (p: P) => <Svg {...p}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></Svg>;
export const IconGift = (p: P) => <Svg {...p}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v9h14v-9M12 8v13" /><path d="M12 8S10.5 3 8 4s.5 4 4 4zM12 8s1.5-5 4-4-.5 4-4 4z" /></Svg>;
export const IconLink = (p: P) => <Svg size={16} {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Svg>;
export const IconEdit = (p: P) => <Svg {...p}><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></Svg>;
export const IconTrash = (p: P) => <Svg size={16} {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></Svg>;
