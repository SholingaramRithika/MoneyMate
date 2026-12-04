import {
  Briefcase, Car, Coffee, Dumbbell, Film, Fuel, Gift, GraduationCap, HeartPulse, House,
  Music, Pill, Plane, Receipt, Shirt, ShoppingBag, Smartphone, Sparkles, Tag, TrendingUp,
  Utensils, Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  Briefcase, Car, Coffee, Dumbbell, Film, Fuel, Gift, GraduationCap, HeartPulse, House,
  Music, Pill, Plane, Receipt, Shirt, ShoppingBag, Smartphone, Sparkles, Tag, TrendingUp,
  Utensils, Wallet,
};

export function getCategoryIcon(name: string): LucideIcon {
  return ICONS[name] ?? Tag;
}

export const UNCATEGORIZED = { name: 'Uncategorized', icon: 'Tag', color: '#94a3b8' };
