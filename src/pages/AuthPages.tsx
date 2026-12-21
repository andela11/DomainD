import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { RouteKey } from '../types/documind.ts';

interface AuthPagesProps {
  mode: 'login' | 'register' | 'forgot_password';
  onNavigate: (route: RouteKey) => void;
}

function formatAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'Cette adresse e-mail est déjà associée à un compte.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Le mot de passe doit contenir au moins 6 caractères.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'La connexion par e-mail/mot de passe doit être activée dans la console Firebase Authentication. En attendant, vous pouvez utiliser la connexion Google ci-dessous.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'La fenêtre de connexion Google a été fermée avant la fin.';
  }
  return 'Une erreur est survenue lors de l’authentification. Veuillez réessayer.';
}

export function AuthPages({ mode, onNavigate }: AuthPagesProps) {
  const { signInWithGoogle, signInWithEmail, registerWithEmail, resetPassword } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleGoogle = async () => {
    setError('');
    setSuccessMsg('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      onNavigate('dashboard');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        onNavigate('dashboard');
      } else if (mode === 'register') {
        if (!fullName.trim()) {
          setError('Veuillez renseigner votre nom complet.');
          setLoading(false);
          return;
        }
        await registerWithEmail(fullName, email, password);
        onNavigate('dashboard');
      } else {
        await resetPassword(email);
        setSuccessMsg('Un e-mail de réinitialisation a été envoyé si ce compte existe.');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#0A1128] text-white p-12 flex-col justify-between">
        <div>
          <button
            onClick={() => onNavigate('home')}
            className="font-display text-xl font-bold tracking-tight cursor-pointer"
          >
            DOCUMIND AI
          </button>
          <p className="text-sm text-blue-300 mt-2">Vos documents, plus intelligents.</p>
        </div>

        <div className="max-w-sm">
          <h2 className="font-display text-3xl font-bold leading-tight">
            Créez et gérez vos documents professionnels en toute confiance.
          </h2>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed">
            CV, lettres de motivation, mémoires, rapports de stage et analyses PDF/DOCX centralisés dans votre espace sécurisé.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Cameroun &amp; Afrique francophone · Français / Anglais prêt
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center items-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
          <div className="lg:hidden mb-6">
            <button
              onClick={() => onNavigate('home')}
              className="font-display text-lg font-bold text-[#0A1128] cursor-pointer"
            >
              DOCUMIND AI
            </button>
          </div>

          <h1 className="font-display text-2xl font-bold text-[#0A1128]">
            {mode === 'login' && 'Connexion à votre espace'}
            {mode === 'register' && 'Créer un compte DOCUMIND AI'}
            {mode === 'forgot_password' && 'Réinitialiser le mot de passe'}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            {mode === 'login' && 'Accédez à vos documents, dossiers et générateurs IA.'}
            {mode === 'register' && 'Commencez gratuitement avec 25 requêtes IA par mois.'}
            {mode === 'forgot_password' && 'Recevez un lien sécurisé pour définir un nouveau mot de passe.'}
          </p>

          {error && (
            <div className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode !== 'forgot_password' && (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={googleLoading}
                className="mt-6 w-full py-2.5 px-4 border border-slate-300 rounded-lg text-sm font-medium text-[#0A1128] bg-white hover:bg-slate-50 transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                )}
                Continuer avec Google
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <div className="flex-1 h-px bg-slate-200" />
                <span>ou par e-mail</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nom complet</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex. Jean-Paul Kamga"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Adresse e-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@exemple.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {mode !== 'forgot_password' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">Mot de passe</label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('forgot_password')}
                      className="text-xs text-[#2563EB] hover:underline cursor-pointer"
                    >
                      Mot de passe oublié ?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#0A1128] hover:bg-[#111D3B] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'login' && 'Se connecter'}
              {mode === 'register' && 'Créer mon compte'}
              {mode === 'forgot_password' && 'Envoyer le lien'}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-600 space-y-2">
            {mode === 'login' && (
              <p>
                Pas encore de compte ?{' '}
                <button
                  onClick={() => onNavigate('register')}
                  className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  Inscription gratuite
                </button>
              </p>
            )}
            {mode === 'register' && (
              <p>
                Vous avez déjà un compte ?{' '}
                <button
                  onClick={() => onNavigate('login')}
                  className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  Se connecter
                </button>
              </p>
            )}
            {mode === 'forgot_password' && (
              <button
                onClick={() => onNavigate('login')}
                className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Retour à la connexion
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
