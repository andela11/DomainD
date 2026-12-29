import { AlertCircle, Check, Loader2, Lock, Smartphone } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PublicFooter, PublicHeader } from '../components/PublicHeader.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { fetchPaymentConfig, initiatePayment, type PaymentConfigResponse } from '../lib/apiClient.ts';
import {
  createPendingPayment,
  createSubscriptionRequest,
  listPlans,
} from '../lib/firestoreService.ts';
import {
  DEFAULT_PLANS,
  type PaymentMethod,
  type PlanConfig,
  type RouteKey,
} from '../types/documind.ts';

interface PricingPageProps {
  onNavigate: (route: RouteKey) => void;
  embedded?: boolean;
}

function formatFcfa(amount: number): string {
  if (amount <= 0) return '0 FCFA';
  return `${amount.toLocaleString('fr-FR')} FCFA`;
}

export function PricingPage({ onNavigate, embedded = false }: PricingPageProps) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [plans, setPlans] = useState<PlanConfig[]>(DEFAULT_PLANS);
  const [gateway, setGateway] = useState<PaymentConfigResponse | null>(null);

  const [selectedPlan, setSelectedPlan] = useState<'personal' | 'pro' | 'business' | null>(null);
  const [paymentPreference, setPaymentPreference] = useState<PaymentMethod>('mtn_momo');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

  useEffect(() => {
    void listPlans().then((remote) => {
      if (remote.length > 0) {
        const order: Record<string, number> = { free: 0, personal: 1, pro: 2, business: 3 };
        const merged = DEFAULT_PLANS.map((def) => {
          const found = remote.find((r) => r.id === def.id);
          return found ? { ...def, ...found, highlighted: def.highlighted } : def;
        }).sort((a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9));
        setPlans(merged);
      }
    });

    void fetchPaymentConfig()
      .then(setGateway)
      .catch(() =>
        setGateway({
          configured: false,
          provider: 'none',
          methods: ['mtn_momo', 'orange_money', 'card'],
          message:
            'La passerelle de paiement en ligne (MTN MoMo / Orange Money / Carte) est en attente de configuration marchand.',
        }),
      );
  }, []);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !selectedPlan) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const init = await initiatePayment({
        planId: selectedPlan,
        billingCycle: billing,
        method: paymentPreference,
        phone,
      });

      // Only record pending payment client-side if the server did not already persist payments/{txRef}
      const writes: Array<Promise<unknown>> = [
        createSubscriptionRequest({
          ownerId: user.uid,
          userEmail: user.email || '',
          requestedPlan: selectedPlan,
          billingCycle: billing,
          paymentPreference,
          phone,
        }),
      ];
      if (!init.persisted) {
        writes.push(
          createPendingPayment({
            ownerId: user.uid,
            userEmail: user.email || '',
            txRef: init.txRef,
            provider: init.provider,
            method: paymentPreference,
            planId: selectedPlan,
            billingCycle: billing,
            amountFcfa: init.amountFcfa,
            phone,
          }),
        );
      }
      await Promise.all(writes);

      if (init.configured && init.paymentUrl) {
        setFeedback({
          type: 'success',
          text: `Transaction ${init.txRef} créée (${formatFcfa(init.amountFcfa)}). Utilisez le lien de paiement sécurisé ci-dessous pour finaliser.`,
        });
        showToast('Transaction de paiement initialisée.', 'success');
        window.location.assign(init.paymentUrl);
        return;
      }

      setFeedback({
        type: 'warning',
        text: `${init.message} Référence enregistrée en attente : ${init.txRef} (${formatFcfa(init.amountFcfa)}). Votre abonnement ne sera activé qu’après validation réelle.`,
      });
      showToast('Demande enregistrée — passerelle en attente de configuration.', 'warning');
      setSelectedPlan(null);
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Impossible d’enregistrer votre demande.';
      setFeedback({ type: 'error', text });
      showToast(text, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className={embedded ? 'w-full' : 'max-w-7xl mx-auto px-6 py-16 w-full'}>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#2563EB] mb-2">
            Tarification adaptée au Cameroun (FCFA / XAF)
          </p>
          <h1
            className={`${embedded ? 'text-2xl' : 'text-4xl'} font-display font-bold tracking-tight text-[#0A1128]`}
          >
            Quatre offres claires pour chaque besoin
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Démarrez gratuitement puis évoluez selon votre volume de documents et de générations IA.
            Paiements prévus : MTN Mobile Money, Orange Money et carte bancaire.
          </p>
        </div>

        {/* Billing Toggle */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              billing === 'monthly'
                ? 'bg-white text-[#0A1128] shadow-sm'
                : 'text-slate-600 hover:text-[#0A1128]'
            }`}
          >
            Mensuel
          </button>
          <button
            type="button"
            onClick={() => setBilling('annual')}
            className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              billing === 'annual'
                ? 'bg-white text-[#0A1128] shadow-sm'
                : 'text-slate-600 hover:text-[#0A1128]'
            }`}
          >
            Annuel (2 mois offerts)
          </button>
        </div>
      </div>

      {/* Transparent Payment Gateway Status */}
      {gateway && !gateway.configured && (
        <div className="mb-8 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-semibold">Passerelle de paiement en attente de configuration</p>
            <p className="text-amber-800/90 mt-0.5">{gateway.message}</p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`mb-8 p-4 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : feedback.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans.map((plan) => {
          const isCurrent =
            profile?.plan === plan.id ||
            (plan.id === 'personal' && profile?.plan === 'student') ||
            (plan.id === 'business' && profile?.plan === 'enterprise');
          const isPro = plan.id === 'pro';
          const price = billing === 'monthly' ? plan.priceMonthlyFcfa : plan.priceAnnualFcfa;

          return (
            <div
              key={plan.id}
              className={`rounded-xl p-6 flex flex-col justify-between border ${
                isPro
                  ? 'bg-[#0A1128] text-white border-[#0A1128]'
                  : 'bg-white text-[#0A1128] border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold">{plan.name}</h2>
                  {isPro && (
                    <span className="text-[11px] font-medium text-blue-300">Recommandé</span>
                  )}
                </div>
                <p className={`text-xs mt-1 ${isPro ? 'text-slate-300' : 'text-slate-500'}`}>
                  {plan.audience}
                </p>

                <div className="mt-6 pb-5 border-b border-current/10">
                  <p className="font-display text-2xl font-bold tabular-nums">
                    {formatFcfa(price)}
                  </p>
                  <p className={`text-xs mt-1 ${isPro ? 'text-slate-400' : 'text-slate-500'}`}>
                    {price === 0 ? 'Gratuit sans carte' : billing === 'monthly' ? 'par mois' : 'par an'}
                  </p>
                </div>

                <div
                  className={`mt-4 space-y-1 text-xs font-medium tabular-nums ${
                    isPro ? 'text-blue-200' : 'text-[#2563EB]'
                  }`}
                >
                  <p>{plan.aiQuotaLimit.toLocaleString('fr-FR')} générations IA / mois</p>
                  <p>{plan.docQuotaLimit.toLocaleString('fr-FR')} documents enregistrés</p>
                </div>

                <ul className="mt-5 space-y-2.5">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs leading-relaxed">
                      <Check
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isPro ? 'text-blue-400' : 'text-[#2563EB]'
                        }`}
                      />
                      <span className={isPro ? 'text-slate-200' : 'text-slate-600'}>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg border cursor-default ${
                      isPro
                        ? 'border-slate-700 text-slate-300'
                        : 'border-slate-200 text-slate-500 bg-slate-50'
                    }`}
                  >
                    Offre actuelle
                  </button>
                ) : plan.id === 'free' ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(user ? 'dashboard' : 'register')}
                    className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg border border-slate-300 text-[#0A1128] hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {user ? 'Ouvrir mon espace' : 'Commencer gratuitement'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        onNavigate('register');
                        return;
                      }
                      setSelectedPlan(plan.id as 'personal' | 'pro' | 'business');
                      setFeedback(null);
                    }}
                    className={`w-full py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      isPro
                        ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                        : 'bg-[#0A1128] text-white hover:bg-[#111D3B]'
                    }`}
                  >
                    Choisir {plan.name}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Checkout / Request Form */}
      {selectedPlan && user && (
        <div className="mt-10 bg-white border border-slate-200 rounded-xl p-6 max-w-xl">
          <div className="flex items-center gap-2 text-[#0A1128]">
            <Lock className="w-4 h-4 text-[#2563EB]" />
            <h3 className="font-display text-lg font-bold">
              Souscription : {plans.find((p) => p.id === selectedPlan)?.name} (
              {billing === 'monthly' ? 'Mensuel' : 'Annuel'})
            </h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Le montant canonique est vérifié côté serveur.{' '}
            {gateway?.configured
              ? 'Vous serez redirigé vers la page de paiement sécurisée.'
              : 'La passerelle étant en attente de configuration, la transaction sera enregistrée en statut « En attente » sans aucun débit.'}
          </p>

          <form onSubmit={handleCheckout} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Moyen de paiement
              </label>
              <select
                value={paymentPreference}
                onChange={(e) => setPaymentPreference(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB] bg-white"
              >
                <option value="mtn_momo">MTN Mobile Money (MoMo)</option>
                <option value="orange_money">Orange Money Cameroun</option>
                <option value="card">Carte bancaire (Visa / Mastercard)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-slate-500" />
                  Numéro de téléphone (Mobile Money / contact)
                </span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+237 6XX XXX XXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {gateway?.configured ? 'Procéder au paiement' : 'Enregistrer la demande'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-[#0A1128] cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <PublicHeader activeRoute="pricing" onNavigate={onNavigate} />
      <main className="flex-1">{content}</main>
      <PublicFooter onNavigate={onNavigate} />
    </div>
  );
}
