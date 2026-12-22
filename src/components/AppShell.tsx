import {
  BookOpen,
  FilePlus2,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  MailCheck,
  Menu,
  MessageSquareText,
  PenTool,
  Settings,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { getCopy } from '../lib/i18n.ts';
import { PLAN_LABELS, type RouteKey } from '../types/documind.ts';

interface AppShellProps {
  activeRoute: RouteKey;
  pageTitle: string;
  onNavigate: (route: RouteKey) => void;
  onCreateBlankDoc: () => void;
  children: ReactNode;
}

export function AppShell({ activeRoute, pageTitle, onNavigate, onCreateBlankDoc, children }: AppShellProps) {
  const { user, profile, isAdmin, isUnlimited, locale, setLocale, logout, resendVerificationEmail } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const copy = getCopy(locale);

  const navItems: Array<{ key: RouteKey; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'dashboard', label: copy.sidebar.dashboard, icon: LayoutDashboard },
    { key: 'library', label: copy.sidebar.library, icon: FolderOpen },
    { key: 'cv_generator', label: copy.sidebar.cv, icon: FileText },
    { key: 'cover_letter', label: copy.sidebar.coverLetter, icon: PenTool },
    { key: 'academic', label: copy.sidebar.academic, icon: BookOpen },
    { key: 'assistant', label: copy.sidebar.assistant, icon: MessageSquareText },
    { key: 'templates', label: copy.sidebar.templates, icon: LayoutTemplate },
    { key: 'editor', label: copy.sidebar.editor, icon: FilePlus2 },
    ...(isAdmin ? [{ key: 'admin' as RouteKey, label: 'Administration', icon: ShieldCheck }] : []),
  ];

  const handleNav = (key: RouteKey) => {
    onNavigate(key);
    setMobileOpen(false);
  };

  const handleVerify = async () => {
    try {
      await resendVerificationEmail();
      setVerificationSent(true);
    } catch {
      setVerificationSent(false);
    }
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#0A1128] text-slate-300">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80 shrink-0">
        <button
          onClick={() => handleNav('dashboard')}
          className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
        >
          DOCUMIND AI
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white cursor-pointer"
          aria-label="Fermer le menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 pt-4">
        <button
          onClick={() => {
            onCreateBlankDoc();
            setMobileOpen(false);
          }}
          className="w-full py-2.5 px-3 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4 shrink-0" />
          <span>{copy.sidebar.newDoc}</span>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.key || (item.key === 'library' && activeRoute === 'document_detail');
          return (
            <button
              key={item.key}
              onClick={() => handleNav(item.key)}
              className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white/10 text-white'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom account & quota panel */}
      <div className="p-4 border-t border-slate-800/80 space-y-3 shrink-0">
        {profile && (
          <div className="text-xs text-slate-400 space-y-1.5">
            <div className="flex items-center justify-between">
              <span>{isUnlimited ? 'Administrateur' : (PLAN_LABELS[profile.plan] ?? PLAN_LABELS.free)}</span>
              <span className="font-mono tabular-nums text-slate-300">
                {isUnlimited ? 'Illimité' : `${profile.aiUsedThisMonth ?? 0}/${profile.aiQuotaLimit ?? 25} IA`}
              </span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${isUnlimited ? 'bg-emerald-500' : 'bg-[#2563EB]'}`}
                style={{
                  width: isUnlimited
                    ? '100%'
                    : `${Math.min(100, Math.round(((profile.aiUsedThisMonth ?? 0) / Math.max(1, profile.aiQuotaLimit ?? 25)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            onClick={() => handleNav('profile')}
            className={`flex-1 flex items-center gap-2 text-xs font-medium py-1.5 px-2 rounded-md transition-colors cursor-pointer ${
              activeRoute === 'profile' ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{copy.sidebar.profile}</span>
          </button>
          <button
            onClick={() => setLocale(locale === 'fr' ? 'en' : 'fr')}
            className="text-xs font-mono px-2 py-1.5 rounded-md border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 cursor-pointer shrink-0"
            title="Changer de langue"
          >
            {locale.toUpperCase()}
          </button>
        </div>

        <button
          onClick={async () => {
            await logout();
            onNavigate('home');
          }}
          className="w-full flex items-center gap-2 text-xs text-slate-400 hover:text-white px-2 py-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{copy.sidebar.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[80vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-[#0A1128] cursor-pointer"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-base sm:text-lg font-bold text-[#0A1128] truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0 text-xs text-slate-600">
            <span className="hidden sm:inline truncate max-w-[180px]">
              {profile?.displayName || user?.displayName || user?.email}
            </span>
            <button
              onClick={() => onNavigate('profile')}
              className="w-8 h-8 rounded-full bg-[#0A1128] text-white text-xs font-semibold flex items-center justify-center shrink-0 cursor-pointer"
              title="Profil et paramètres"
            >
              {(profile?.displayName || user?.email || 'U').slice(0, 1).toUpperCase()}
            </button>
          </div>
        </header>

        {/* Email verification reminder for email/password accounts */}
        {user && !user.emailVerified && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 no-print">
            <div className="flex items-center gap-2">
              <MailCheck className="w-4 h-4 shrink-0" />
              <span>
                Votre adresse e-mail ({user.email}) n’est pas encore vérifiée.
                {verificationSent && ' Un nouveau lien vient d’être envoyé.'}
              </span>
            </div>
            <button
              onClick={handleVerify}
              className="font-semibold underline hover:text-amber-950 cursor-pointer whitespace-nowrap"
            >
              Renvoyer le lien de vérification
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {profile?.suspended && !isAdmin ? (
            <div className="max-w-lg mx-auto my-16 bg-white border border-red-200 rounded-2xl p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="font-display text-xl font-bold text-[#0A1128]">Compte suspendu</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                L’accès à votre espace de travail DOCUMIND AI est temporairement suspendu par l’administration. Veuillez contacter le support pour vérifier la situation de votre compte.
              </p>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onNavigate('home');
                }}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0A1128] hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Se déconnecter
              </button>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
