export type CvDesignId =
  | 'horizon'
  | 'prestige'
  | 'studio'
  | 'editorial'
  | 'atlas'
  | 'classique';

export interface CvDesignMeta {
  id: CvDesignId;
  name: string;
  tagline: string;
  styleNote: string;
}

export const CV_DESIGNS: CvDesignMeta[] = [
  {
    id: 'horizon',
    name: 'Horizon',
    tagline: 'Colonne latérale colorée',
    styleNote: 'Moderne 2 colonnes',
  },
  {
    id: 'prestige',
    name: 'Prestige',
    tagline: 'Bandeau dirigeant',
    styleNote: 'Cadre & exécutif',
  },
  {
    id: 'studio',
    name: 'Studio',
    tagline: 'Teinte douce & barres',
    styleNote: 'Créatif épuré',
  },
  {
    id: 'editorial',
    name: 'Éditorial',
    tagline: 'Typographie magazine',
    styleNote: 'Minimaliste chic',
  },
  {
    id: 'atlas',
    name: 'Atlas',
    tagline: 'Blocs structurés',
    styleNote: 'Corporate équilibré',
  },
  {
    id: 'classique',
    name: 'Classique ATS',
    tagline: 'Lecture recruteur',
    styleNote: 'Sobre & optimal',
  },
];

export interface CvColorPalette {
  id: string;
  name: string;
  primary: string;   // Dark / sidebar / header color
  accent: string;    // Highlight / line / tag color
  softBg: string;    // Light tint background
  mutedText: string; // Subtitle on dark bg
}

export const CV_PALETTES: CvColorPalette[] = [
  {
    id: 'navy_blue',
    name: 'Bleu Nuit',
    primary: '#0A1128',
    accent: '#2563EB',
    softBg: '#EFF6FF',
    mutedText: '#BFDBFE',
  },
  {
    id: 'ocean',
    name: 'Océan',
    primary: '#0F3D5E',
    accent: '#0284C7',
    softBg: '#F0F9FF',
    mutedText: '#BAE6FD',
  },
  {
    id: 'emerald',
    name: 'Émeraude',
    primary: '#064E3B',
    accent: '#059669',
    softBg: '#ECFDF5',
    mutedText: '#A7F3D0',
  },
  {
    id: 'bordeaux',
    name: 'Bordeaux',
    primary: '#4C0519',
    accent: '#BE123C',
    softBg: '#FFF1F2',
    mutedText: '#FECDD3',
  },
  {
    id: 'indigo',
    name: 'Indigo',
    primary: '#1E1B4B',
    accent: '#6D28D9',
    softBg: '#F5F3FF',
    mutedText: '#DDD6FE',
  },
  {
    id: 'graphite_gold',
    name: 'Anthracite Or',
    primary: '#18181B',
    accent: '#B45309',
    softBg: '#FFFBEB',
    mutedText: '#FDE68A',
  },
];

export function getPaletteById(id: string): CvColorPalette {
  return CV_PALETTES.find((p) => p.id === id) ?? CV_PALETTES[0];
}

export function splitCommaItems(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function splitDescriptionLines(raw: string): string[] {
  return raw
    .split('\n')
    .map((l) => l.trim().replace(/^[-•*]\s*/, ''))
    .filter(Boolean);
}

export function getInitials(fullName: string): string {
  const parts = (fullName || 'CV')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
