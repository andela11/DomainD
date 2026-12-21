import { useAuth } from '../contexts/AuthContext.tsx';
import type { RouteKey } from '../types/documind.ts';

interface PublicHeaderProps {
  activeRoute: RouteKey;
  onNavigate: (route: RouteKey) => void;
}

export function PublicHeader({ activeRoute, onNavigate }: PublicHeaderProps) {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          onClick={() => onNavigate('home')}
          className="font-display text-lg font-bold tracking-tight text-[#0A1128] whitespace-nowrap shrink-0 cursor-pointer"
        >
          DOCUMIND AI
        </button>

        {/* Zone 2: 4 clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <button
            onClick={() => onNavigate('home')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0A1128] ${
              activeRoute === 'home' ? 'text-[#0A1128] font-semibold' : ''
            }`}
          >
            Accueil
          </button>
          <button
            onClick={() => onNavigate('features')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0A1128] ${
              activeRoute === 'features' ? 'text-[#0A1128] font-semibold' : ''
            }`}
          >
            Fonctionnalités
          </button>
          <button
            onClick={() => onNavigate('pricing')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0A1128] ${
              activeRoute === 'pricing' ? 'text-[#0A1128] font-semibold' : ''
            }`}
          >
            Tarifs
          </button>
          {!user && (
            <button
              onClick={() => onNavigate('login')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-[#0A1128] ${
                activeRoute === 'login' ? 'text-[#0A1128] font-semibold' : ''
              }`}
            >
              Connexion
            </button>
          )}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            onClick={() => onNavigate(user ? 'dashboard' : 'register')}
            className="px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? 'Mon espace' : 'Créer un compte'}
          </button>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter({ onNavigate }: { onNavigate: (route: RouteKey) => void }) {
  return (
    <footer className="bg-[#0A1128] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div>
          <p className="font-display text-lg font-bold text-white">DOCUMIND AI</p>
          <p className="text-sm text-slate-400 mt-1">
            Vos documents, plus intelligents. Conçu pour le Cameroun et l’Afrique francophone.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-sm">
          <button onClick={() => onNavigate('features')} className="hover:text-white transition-colors cursor-pointer">
            Fonctionnalités
          </button>
          <button onClick={() => onNavigate('pricing')} className="hover:text-white transition-colors cursor-pointer">
            Tarifs
          </button>
          <button onClick={() => onNavigate('privacy')} className="hover:text-white transition-colors cursor-pointer">
            Confidentialité
          </button>
          <button onClick={() => onNavigate('terms')} className="hover:text-white transition-colors cursor-pointer">
            CGU
          </button>
          <button onClick={() => onNavigate('data_retention')} className="hover:text-white transition-colors cursor-pointer">
            Conservation
          </button>
          <button onClick={() => onNavigate('login')} className="hover:text-white transition-colors cursor-pointer">
            Connexion
          </button>
        </div>
      </div>
      <div className="border-t border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <span>© 2026 DOCUMIND AI. Tous droits réservés.</span>
          <span>Français · Architecture prête pour l’anglais · Yaoundé &amp; Douala</span>
        </div>
      </div>
    </footer>
  );
}
