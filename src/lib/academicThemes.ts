export type AcademicDesignId =
  | 'universite'
  | 'lmd_classique'
  | 'moderne_rapport'
  | 'editorial_recherche'
  | 'prestige_soutenance'
  | 'epure_synthese';

export interface AcademicDesignMeta {
  id: AcademicDesignId;
  name: string;
  tagline: string;
  usesSerif: boolean;
}

export const ACADEMIC_DESIGNS: AcademicDesignMeta[] = [
  {
    id: 'universite',
    name: 'Université',
    tagline: 'Bandeau officiel & cadre sobre',
    usesSerif: false,
  },
  {
    id: 'lmd_classique',
    name: 'LMD Classique',
    tagline: 'Mémoire centré & serif double filet',
    usesSerif: true,
  },
  {
    id: 'moderne_rapport',
    name: 'Rapport Pro',
    tagline: 'Colonne latérale & fiches claires',
    usesSerif: false,
  },
  {
    id: 'editorial_recherche',
    name: 'Recherche',
    tagline: 'Style revue scientifique serif',
    usesSerif: true,
  },
  {
    id: 'prestige_soutenance',
    name: 'Soutenance',
    tagline: 'Couverture sombre impactante',
    usesSerif: false,
  },
  {
    id: 'epure_synthese',
    name: 'Épuré',
    tagline: 'Minimaliste pour exposés & synthèses',
    usesSerif: false,
  },
];

export interface AcademicColorPalette {
  id: string;
  name: string;
  primary: string;
  accent: string;
  softBg: string;
  mutedText: string;
}

export const ACADEMIC_PALETTES: AcademicColorPalette[] = [
  {
    id: 'navy_royal',
    name: 'Bleu Académique',
    primary: '#0A1128',
    accent: '#2563EB',
    softBg: '#EFF6FF',
    mutedText: '#BFDBFE',
  },
  {
    id: 'violet_campus',
    name: 'Violet Faculté',
    primary: '#2E1065',
    accent: '#6D28D9',
    softBg: '#F5F3FF',
    mutedText: '#DDD6FE',
  },
  {
    id: 'burgundy_gold',
    name: 'Bordeaux & Or',
    primary: '#450A0A',
    accent: '#B45309',
    softBg: '#FEF2F2',
    mutedText: '#FDE68A',
  },
  {
    id: 'emerald_uni',
    name: 'Vert Émeraude',
    primary: '#064E3B',
    accent: '#059669',
    softBg: '#ECFDF5',
    mutedText: '#A7F3D0',
  },
  {
    id: 'ocean_campus',
    name: 'Océan Sciences',
    primary: '#0C4A6E',
    accent: '#0284C7',
    softBg: '#F0F9FF',
    mutedText: '#BAE6FD',
  },
  {
    id: 'slate_ochre',
    name: 'Anthracite Sobre',
    primary: '#18181B',
    accent: '#475569',
    softBg: '#F8FAFC',
    mutedText: '#CBD5E1',
  },
];

export function getAcademicPaletteById(id: string): AcademicColorPalette {
  return ACADEMIC_PALETTES.find((p) => p.id === id) ?? ACADEMIC_PALETTES[0];
}

export function getAcademicDesignMeta(id: AcademicDesignId): AcademicDesignMeta {
  return ACADEMIC_DESIGNS.find((d) => d.id === id) ?? ACADEMIC_DESIGNS[0];
}

export function getInstitutionInitials(name: string): string {
  const cleaned = (name || 'DOCUMIND')
    .trim()
    .replace(/[^A-Za-zÀ-ÿ0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  if (cleaned.length === 0) return 'DM';
  if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
  return `${cleaned[0][0]}${cleaned[1][0]}`.toUpperCase();
}

export interface AcademicDocumentMeta {
  title: string;
  docTypeLabel: string;
  institution: string;
  academicLevel: string;
  authorName: string;
  supervisor: string;
  academicYear: string;
  citationStyle: string;
  problemStatement?: string;
  logoDataUrl?: string;
}

export type AcademicBlock =
  | { type: 'h1' | 'h2' | 'h3'; text: string }
  | { type: 'p' | 'blockquote'; text: string }
  | { type: 'ul' | 'ol'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] };

export function parseAcademicHtmlBlocks(html: string): AcademicBlock[] {
  if (!html || typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocks: AcademicBlock[] = [];

  const visitChildren = (parent: Element) => {
    for (const node of Array.from(parent.children)) {
      const tag = node.tagName.toLowerCase();
      if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
        const text = (node.textContent || '').trim();
        if (text) {
          blocks.push({ type: tag === 'h4' ? 'h3' : tag, text });
        }
      } else if (tag === 'p') {
        const text = (node.textContent || '').trim();
        if (text) blocks.push({ type: 'p', text });
      } else if (tag === 'blockquote') {
        const text = (node.textContent || '').trim();
        if (text) blocks.push({ type: 'blockquote', text });
      } else if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(node.querySelectorAll(':scope > li'))
          .map((li) => (li.textContent || '').trim())
          .filter(Boolean);
        if (items.length > 0) {
          blocks.push({ type: tag, items });
        }
      } else if (tag === 'table') {
        const headerCells = Array.from(node.querySelectorAll('thead th, thead td'))
          .map((c) => (c.textContent || '').trim());
        const bodyTrs = Array.from(node.querySelectorAll('tbody tr'));
        const allTrs = bodyTrs.length > 0 ? bodyTrs : Array.from(node.querySelectorAll('tr'));
        let headers = headerCells;
        const rows: string[][] = [];
        for (let i = 0; i < allTrs.length; i++) {
          const cells = Array.from(allTrs[i].querySelectorAll('th, td')).map((c) =>
            (c.textContent || '').trim(),
          );
          if (cells.length === 0) continue;
          if (headers.length === 0 && i === 0 && allTrs[i].querySelector('th')) {
            headers = cells;
          } else {
            rows.push(cells);
          }
        }
        if (headers.length > 0 || rows.length > 0) {
          blocks.push({ type: 'table', headers, rows });
        }
      } else if (tag === 'div' || tag === 'section' || tag === 'article') {
        if (node.children.length > 0) {
          visitChildren(node);
        } else {
          const text = (node.textContent || '').trim();
          if (text) blocks.push({ type: 'p', text });
        }
      }
    }
  };

  visitChildren(doc.body);
  return blocks;
}
