import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { ToastProvider } from './contexts/ToastContext.tsx';
import { AcademicGeneratorPage } from './pages/AcademicGeneratorPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AssistantPage } from './pages/AssistantPage.tsx';
import { AuthPages } from './pages/AuthPages.tsx';
import { CoverLetterPage } from './pages/CoverLetterPage.tsx';
import { CvGeneratorPage } from './pages/CvGeneratorPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { DocumentDetailPage } from './pages/DocumentDetailPage.tsx';
import { EditorPage } from './pages/EditorPage.tsx';
import { FeaturesPage } from './pages/FeaturesPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LegalPages } from './pages/LegalPages.tsx';
import { LibraryPage } from './pages/LibraryPage.tsx';
import { PricingPage } from './pages/PricingPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { TemplatesPage } from './pages/TemplatesPage.tsx';
import type { RouteKey } from './types/documind.ts';

const PUBLIC_ROUTES = new Set<RouteKey>([
  'home',
  'features',
  'pricing',
  'login',
  'register',
  'forgot_password',
  'privacy',
  'terms',
  'data_retention',
]);

const PAGE_TITLES: Record<RouteKey, string> = {
  home: 'DOCUMIND AI',
  features: 'Fonctionnalités',
  pricing: 'Tarifs',
  login: 'Connexion',
  register: 'Inscription',
  forgot_password: 'Mot de passe oublié',
  dashboard: 'Tableau de bord',
  cv_generator: 'Générateur de CV',
  cover_letter: 'Lettres de motivation',
  academic: 'Documents académiques',
  assistant: 'Assistant documentaire IA',
  templates: 'Modèles de documents',
  editor: 'Éditeur documentaire',
  library: 'Bibliothèque de documents',
  document_detail: 'Détail du document',
  profile: 'Profil & paramètres',
  admin: 'Administration',
  privacy: 'Politique de confidentialité',
  terms: 'Conditions générales d’utilisation',
  data_retention: 'Conservation des données',
};

function DocumindRouter() {
  const { authReady, user } = useAuth();
  const [route, setRoute] = useState<RouteKey>('home');
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);

  // Sync URL hash for clean client-side navigation
  useEffect(() => {
    const syncFromHash = () => {
      const raw = window.location.hash.replace(/^#\/?/, '') as RouteKey;
      if (raw && raw in PAGE_TITLES) {
        setRoute(raw);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const navigate = useCallback((next: RouteKey) => {
    setRoute(next);
    window.location.hash = next === 'home' ? '' : `#/${next}`;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const openEditor = useCallback((docId: string | null) => {
    setSelectedDocumentId(docId);
    navigate('editor');
  }, [navigate]);

  const openDetail = useCallback((docId: string) => {
    setSelectedDocumentId(docId);
    navigate('document_detail');
  }, [navigate]);

  const createBlankDoc = useCallback(() => {
    setSelectedDocumentId(null);
    navigate('editor');
  }, [navigate]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center gap-3 text-sm text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
        <span>Chargement de DOCUMIND AI…</span>
      </div>
    );
  }

  // Public routes
  if (route === 'home') return <HomePage onNavigate={navigate} />;
  if (route === 'features') return <FeaturesPage onNavigate={navigate} />;
  if (route === 'pricing') return <PricingPage onNavigate={navigate} />;
  if (route === 'privacy' || route === 'terms' || route === 'data_retention') {
    return <LegalPages kind={route} onNavigate={navigate} />;
  }
  if (route === 'login' || route === 'register' || route === 'forgot_password') {
    return <AuthPages mode={route} onNavigate={navigate} />;
  }

  // Auth gate for workspace routes
  if (!user && !PUBLIC_ROUTES.has(route)) {
    return <AuthPages mode="login" onNavigate={navigate} />;
  }

  return (
    <AppShell
      activeRoute={route}
      pageTitle={PAGE_TITLES[route]}
      onNavigate={navigate}
      onCreateBlankDoc={createBlankDoc}
    >
      {route === 'dashboard' && (
        <DashboardPage
          onNavigate={navigate}
          onOpenEditor={(id) => openEditor(id)}
          onOpenDetail={openDetail}
          onCreateBlankDoc={createBlankDoc}
        />
      )}
      {route === 'library' && (
        <LibraryPage
          onOpenEditor={(id) => openEditor(id)}
          onOpenDetail={openDetail}
          onCreateBlankDoc={createBlankDoc}
        />
      )}
      {route === 'document_detail' && (
        <DocumentDetailPage
          documentId={selectedDocumentId}
          onBack={() => navigate('library')}
          onOpenEditor={(id) => openEditor(id)}
        />
      )}
      {route === 'cv_generator' && (
        <CvGeneratorPage onOpenEditor={(id) => openEditor(id)} />
      )}
      {route === 'cover_letter' && (
        <CoverLetterPage onOpenEditor={(id) => openEditor(id)} />
      )}
      {route === 'academic' && (
        <AcademicGeneratorPage onOpenEditor={(id) => openEditor(id)} />
      )}
      {route === 'assistant' && (
        <AssistantPage onOpenEditor={(id) => openEditor(id)} />
      )}
      {route === 'templates' && (
        <TemplatesPage onOpenEditor={(id) => openEditor(id)} onNavigate={navigate} />
      )}
      {route === 'editor' && (
        <EditorPage
          documentId={selectedDocumentId}
          onDocumentCreated={(newId) => setSelectedDocumentId(newId)}
        />
      )}
      {route === 'profile' && <ProfilePage onNavigate={navigate} />}
      {route === 'admin' && <AdminPage />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <DocumindRouter />
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
