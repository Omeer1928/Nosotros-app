import type { ComponentType, SVGProps } from 'react';

import { IconBag, IconFork, IconHeart, IconPlane, IconStar, IconTree } from './icons';

/** Categorías de la lista de deseos, con su ícono y color. */
type IconT = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

export const WISH_CATEGORIES: { name: string; Icon: IconT; tone: string }[] = [
  { name: 'Restaurantes', Icon: IconFork, tone: 'bg-accent-soft text-accent-fg' },
  { name: 'Parques', Icon: IconTree, tone: 'bg-green-soft text-green-text' },
  { name: 'Centros comerciales', Icon: IconBag, tone: 'bg-plum-soft text-plum-fg' },
  { name: 'Viajes', Icon: IconPlane, tone: 'bg-amber-soft text-amber-text' },
  { name: 'Actividades', Icon: IconStar, tone: 'bg-accent-soft text-accent-fg' },
  { name: 'Otros', Icon: IconHeart, tone: 'bg-soft text-ink' },
];
export const catOf = (name: string) => WISH_CATEGORIES.find((c) => c.name === name) ?? WISH_CATEGORIES.at(-1)!;

