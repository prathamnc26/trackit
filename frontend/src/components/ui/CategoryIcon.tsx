import {
  Briefcase,
  Building2,
  Car,
  CircleEllipsis,
  Coffee,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  PlusCircle,
  Repeat,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

const ICON_MAP = {
  utensils: Utensils,
  car: Car,
  'shopping-bag': ShoppingBag,
  film: Film,
  zap: Zap,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  plane: Plane,
  home: Home,
  sparkles: Sparkles,
  'circle-ellipsis': CircleEllipsis,
  briefcase: Briefcase,
  laptop: Laptop,
  'building-2': Building2,
  'trending-up': TrendingUp,
  gift: Gift,
  'plus-circle': PlusCircle,
  tag: Tag,
  coffee: Coffee,
  wallet: Wallet,
  repeat: Repeat,
} as const;

export const AVAILABLE_ICON_KEYS = Object.keys(ICON_MAP) as Array<keyof typeof ICON_MAP>;

export function CategoryIcon({
  name,
  className = 'h-4 w-4',
}: {
  name?: string;
  className?: string;
}) {
  const Icon = (name && ICON_MAP[name as keyof typeof ICON_MAP]) || Tag;
  return <Icon className={className} />;
}
