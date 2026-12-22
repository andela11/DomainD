import type { Locale } from '../types/documind.ts';

export const TRANSLATIONS = {
  fr: {
    brand: 'DOCUMIND AI',
    slogan: 'Vos documents, plus intelligents.',
    nav: {
      home: 'Accueil',
      features: 'Fonctionnalités',
      pricing: 'Tarifs',
      dashboard: 'Tableau de bord',
      login: 'Connexion',
      register: 'Créer un compte',
    },
    sidebar: {
      dashboard: 'Tableau de bord',
      library: 'Bibliothèque',
      cv: 'Générateur de CV',
      coverLetter: 'Lettres de motivation',
      academic: 'Documents académiques',
      assistant: 'Assistant documentaire',
      templates: 'Modèles',
      editor: 'Éditeur documentaire',
      pricing: 'Abonnement & tarifs',
      profile: 'Profil & paramètres',
      logout: 'Déconnexion',
      newDoc: 'Nouveau document',
    },
    common: {
      save: 'Enregistrer',
      cancel: 'Annuler',
      delete: 'Supprimer',
      edit: 'Modifier',
      open: 'Ouvrir',
      downloadPdf: 'Exporter en PDF',
      downloadDocx: 'Exporter en Word',
      downloadTxt: 'Exporter en TXT',
      search: 'Rechercher…',
      loading: 'Chargement…',
    },
  },
  en: {
    brand: 'DOCUMIND AI',
    slogan: 'Your documents, made smarter.',
    nav: {
      home: 'Home',
      features: 'Features',
      pricing: 'Pricing',
      dashboard: 'Dashboard',
      login: 'Sign in',
      register: 'Create account',
    },
    sidebar: {
      dashboard: 'Dashboard',
      library: 'Library',
      cv: 'CV Builder',
      coverLetter: 'Cover Letters',
      academic: 'Academic Docs',
      assistant: 'Document Assistant',
      templates: 'Templates',
      editor: 'Document Editor',
      pricing: 'Plans & Pricing',
      profile: 'Profile & Settings',
      logout: 'Sign out',
      newDoc: 'New document',
    },
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      open: 'Open',
      downloadPdf: 'Export PDF',
      downloadDocx: 'Export Word',
      downloadTxt: 'Export TXT',
      search: 'Search…',
      loading: 'Loading…',
    },
  },
} as const;

export function getCopy(locale: Locale) {
  return TRANSLATIONS[locale] ?? TRANSLATIONS.fr;
}
