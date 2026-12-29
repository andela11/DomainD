import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  Save,
  Shield,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { verifyPayment } from '../lib/apiClient.ts';
import { triggerDownload } from '../lib/exporters.ts';
import {
  exportAllUserDataJson,
  listMyPayments,
  listMySubscriptionRequests,
  requestAccountDeletion,
} from '../lib/firestoreService.ts';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PLAN_LABELS,
  ROLE_LABELS,
  type Locale,
  type PaymentRecord,
  type RouteKey,
  type SubscriptionRequest,
} from '../types/documind.ts';
import { PricingPage } from './PricingPage.tsx';

export function ProfilePage({ onNavigate }: { onNavigate: (route: RouteKey) => void }) {
  const { user, profile, isUnlimited, refreshProfile, saveProfileFields, resendVerificationEmail, resetPassword, logout } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [profession, setProfession] = useState(profile?.profession || '');
  const [institution, setInstitution] = useState(profile?.institution || '');
  const [city, setCity] = useState(profile?.city || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [preferredLocale, setPreferredLocale] = useState<Locale>(profile?.preferredLocale || 'fr');

  const [saving, setSaving] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentCheck, setPaymentCheck] = useState<{
    state: 'verifying' | 'success' | 'pending' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setProfession(profile.profession || '');
    setInstitution(profile.institution || '');
    setCity(profile.city || '');
    setPhone(profile.phone || '');
    setPreferredLocale(profile.preferredLocale || 'fr');
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    void listMySubscriptionRequests(user.uid).then(setRequests).catch(() => undefined);
    void listMyPayments(user.uid).then(setPayments).catch(() => undefined);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const searchParams = new URLSearchParams(window.location.search);
    const hashQueryIndex = window.location.hash.indexOf('?');
    const hashParams =
      hashQueryIndex >= 0
        ? new URLSearchParams(window.location.hash.slice(hashQueryIndex + 1))
        : new URLSearchParams();

    const txRef = (searchParams.get('tx_ref') || hashParams.get('tx_ref') || '').trim();
    const transactionId = (
      searchParams.get('transaction_id') ||
      hashParams.get('transaction_id') ||
      ''
    ).trim();
    const flwStatus = (searchParams.get('status') || hashParams.get('status') || '').trim();

    if (!txRef && !transactionId) return;

    let cancelled = false;
    setPaymentCheck({
      state: 'verifying',
      text: 'Vérification de votre transaction auprès de Flutterwave…',
    });

    void verifyPayment({
      txRef: txRef || undefined,
      transactionId: transactionId || undefined,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.verified && res.status === 'succeeded') {
          const expiryText = res.expiresAt
            ? ` Valable jusqu’au ${new Date(res.expiresAt).toLocaleDateString('fr-FR')}.`
            : '';
          if (res.activated) {
            void refreshProfile().catch(() => undefined);
            void listMyPayments(user.uid).then(setPayments).catch(() => undefined);
          }
          setPaymentCheck({
            state: res.activated ? 'success' : 'pending',
            text: res.activated
              ? res.alreadyProcessed
                ? `Paiement déjà confirmé et traité (${res.txRef || txRef}). Votre offre est active.${expiryText}`
                : `Paiement confirmé (${res.txRef || txRef}). Votre offre a été activée automatiquement.${expiryText}`
              : `Paiement confirmé par Flutterwave (${res.txRef || txRef} — ${(res.amountFcfa ?? 0).toLocaleString('fr-FR')} FCFA). ${res.note || 'Activation en cours de finalisation.'}`,
          });
        } else if (res.verified && res.status === 'pending') {
          setPaymentCheck({
            state: 'pending',
            text: `Transaction en attente de confirmation (${res.txRef || txRef}).`,
          });
        } else {
          setPaymentCheck({
            state: 'error',
            text:
              res.reason ||
              (flwStatus === 'cancelled'
                ? 'Le paiement a été annulé.'
                : 'La transaction n’a pas pu être confirmée.'),
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setPaymentCheck({
          state: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Impossible de vérifier le paiement pour le moment.',
        });
      })
      .finally(() => {
        const cleanHash =
          hashQueryIndex >= 0 ? window.location.hash.slice(0, hashQueryIndex) : window.location.hash;
        window.history.replaceState({}, document.title, `${window.location.pathname}${cleanHash}`);
      });

    return () => {
      cancelled = true;
    };
  }, [user, refreshProfile]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setError('');
    try {
      await saveProfileFields({
        displayName,
        profession,
        institution,
        city,
        phone,
        preferredLocale,
      });
      setMsg('Vos informations de profil ont été enregistrées.');
      showToast('Profil mis à jour.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde du profil.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportMyData = async () => {
    if (!user) return;
    setExportingData(true);
    try {
      const json = await exportAllUserDataJson(user.uid);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      triggerDownload(blob, `documind-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`);
      showToast('Export de vos données personnelles téléchargé (JSON).', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible d’exporter vos données.', 'error');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccountData = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      await requestAccountDeletion(user.uid);
      showToast('Vos documents ont été supprimés et la demande de clôture est enregistrée.', 'success');
      await logout();
      onNavigate('home');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de supprimer le compte.', 'error');
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const expiresLabel = profile?.planExpiresAt
    ? profile.planExpiresAt.toDate().toLocaleDateString('fr-FR')
    : 'Sans expiration';

  return (
    <div className="space-y-10">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A1128]">Profil et paramètres</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Gérez vos coordonnées, votre sécurité de compte, vos données personnelles et votre abonnement DOCUMIND AI.
        </p>
      </div>

      {paymentCheck && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            paymentCheck.state === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : paymentCheck.state === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {paymentCheck.state === 'verifying' ? (
            <Loader2 className="w-4 h-4 shrink-0 mt-0.5 animate-spin" />
          ) : paymentCheck.state === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{paymentCheck.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h3 className="font-display text-base font-bold text-[#0A1128]">Informations du compte</h3>

          {msg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nom complet</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Profession / Statut</label>
              <input
                type="text"
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                placeholder="Ex. Étudiant Master, Ingénieur…"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Établissement / Entreprise
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Ex. Université de Yaoundé I"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ville</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Douala, Yaoundé…"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Téléphone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+237 6XX XXX XXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Langue de l’interface
              </label>
              <select
                value={preferredLocale}
                onChange={(e) => setPreferredLocale(e.target.value as Locale)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="fr">Français (principal)</option>
                <option value="en">English (beta)</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0A1128] hover:bg-[#111D3B] rounded-lg cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Enregistrer les modifications
          </button>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#2563EB]" />
              <h3 className="font-display text-base font-bold text-[#0A1128]">
                Compte, abonnement et quotas
              </h3>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">E-mail</span>
                <span className="font-medium text-[#0A1128] truncate max-w-[200px]">
                  {user?.email}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vérification</span>
                <span
                  className={`font-medium ${user?.emailVerified ? 'text-emerald-700' : 'text-amber-700'}`}
                >
                  {user?.emailVerified ? 'Vérifié' : 'En attente'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Rôle</span>
                <span className="font-medium text-[#0A1128]">
                  {ROLE_LABELS[profile?.role ?? 'user']}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Offre active</span>
                <span className="font-semibold text-[#2563EB]">
                  {isUnlimited ? 'Administrateur (illimité)' : PLAN_LABELS[profile?.plan ?? 'free']}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Échéance</span>
                <span className="font-medium text-[#0A1128] tabular-nums">
                  {isUnlimited ? 'Aucune expiration' : expiresLabel}
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-slate-500">Quotas IA</span>
                <span className="font-medium text-[#0A1128]">
                  {isUnlimited ? 'Illimité' : `${profile?.aiUsedThisMonth ?? 0} / ${profile?.aiQuotaLimit ?? 25}`}
                </span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-slate-500">Limite documents</span>
                <span className="font-medium text-[#0A1128]">
                  {isUnlimited ? 'Illimité' : (profile?.docQuotaLimit ?? 20)}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
              {!user?.emailVerified && (
                <button
                  type="button"
                  onClick={async () => {
                    await resendVerificationEmail();
                    setMsg('E-mail de vérification renvoyé.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" /> Vérifier l’e-mail
                </button>
              )}
              {user?.email && (
                <button
                  type="button"
                  onClick={async () => {
                    await resetPassword(user.email!);
                    setMsg('Lien de réinitialisation de mot de passe envoyé.');
                  }}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Réinitialiser le mot de passe
                </button>
              )}
            </div>
          </div>

          {/* Privacy & GDPR controls */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0A1128]">
              Confidentialité &amp; vos données
            </h3>
            <p className="text-xs text-slate-600">
              Téléchargez une copie complète de vos données ou demandez la suppression de votre compte.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={exportingData}
                onClick={() => void handleExportMyData()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-[#0A1128] rounded-lg cursor-pointer"
              >
                {exportingData ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Exporter mes données (JSON)
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-red-200 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Supprimer mon compte
              </button>
            </div>

            {confirmDelete && (
              <div className="mt-2 p-3 rounded-lg bg-red-50 border border-red-200 space-y-2.5 text-xs text-red-900">
                <p>
                  Cette action supprime définitivement vos documents, dossiers et historiques puis signale la clôture du compte. Confirmer ?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDeleteAccountData()}
                    className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
                  >
                    {deleting ? 'Suppression…' : 'Confirmer la suppression'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-md border border-red-200 bg-white text-slate-700 cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-3 text-[11px] text-slate-500">
              <button
                type="button"
                onClick={() => onNavigate('privacy')}
                className="hover:text-[#2563EB] underline cursor-pointer"
              >
                Politique de confidentialité
              </button>
              <button
                type="button"
                onClick={() => onNavigate('terms')}
                className="hover:text-[#2563EB] underline cursor-pointer"
              >
                CGU
              </button>
              <button
                type="button"
                onClick={() => onNavigate('data_retention')}
                className="hover:text-[#2563EB] underline cursor-pointer"
              >
                Conservation des données
              </button>
            </div>
          </div>

          {requests.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#0A1128]">
                Demandes d’abonnement
              </h3>
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="text-xs border-b border-slate-100 pb-2 last:border-b-0 last:pb-0 flex justify-between"
                >
                  <span>
                    {PLAN_LABELS[r.requestedPlan]} · {r.billingCycle === 'monthly' ? 'Mensuel' : 'Annuel'}
                  </span>
                  <span className="text-slate-500">
                    {r.status === 'pending'
                      ? 'En attente'
                      : r.status === 'approved'
                        ? 'Approuvée'
                        : 'Refusée'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Payment History Table */}
      {payments.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 overflow-x-auto">
          <h3 className="font-display text-base font-bold text-[#0A1128] mb-4">
            Historique des transactions
          </h3>
          <table className="w-full text-left text-xs min-w-[560px]">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="pb-2 font-medium">Référence</th>
                <th className="pb-2 font-medium">Offre</th>
                <th className="pb-2 font-medium">Moyen</th>
                <th className="pb-2 font-medium">Montant</th>
                <th className="pb-2 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 font-mono text-[11px] text-slate-700">{p.txRef}</td>
                  <td className="py-2.5 font-medium text-[#0A1128]">
                    {PLAN_LABELS[p.planId]} ({p.billingCycle === 'monthly' ? 'Mensuel' : 'Annuel'})
                  </td>
                  <td className="py-2.5 text-slate-600">{PAYMENT_METHOD_LABELS[p.method]}</td>
                  <td className="py-2.5 font-medium tabular-nums">
                    {p.amountFcfa.toLocaleString('fr-FR')} FCFA
                  </td>
                  <td className="py-2.5 text-slate-600">{PAYMENT_STATUS_LABELS[p.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Embedded FCFA Plans */}
      <div className="pt-6 border-t border-slate-200">
        <PricingPage onNavigate={onNavigate} embedded />
      </div>
    </div>
  );
}
