import { Drama, Mic2, Music, Trophy, type LucideIcon } from 'lucide-react';
import type { EventCategory } from '../api/types';

// One warm gradient per category (no blue/purple), used for card banners and badges.
export const categoryStyle: Record<EventCategory, { icon: LucideIcon; gradient: string; label: string }> = {
  concert:    { icon: Music,  label: 'Concert',    gradient: 'from-[#f97316] to-[#dc2626]' },
  conference: { icon: Mic2,   label: 'Conference', gradient: 'from-[#f59e0b] to-[#ea580c]' },
  sports:     { icon: Trophy, label: 'Sports',     gradient: 'from-[#ef4444] to-[#be123c]' },
  theatre:    { icon: Drama,  label: 'Theatre',    gradient: 'from-[#e11d48] to-[#9a3412]' },
};
