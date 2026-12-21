import {
  Activity,
  Ban,
  Check,
  CreditCard,
  FileText,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { fetchAiStatus, type AiStatusResponse } from '../lib/apiClient.ts';
import { isPrimaryAdminEmail } from '../lib/permissions.ts';
import {
  adminCreateTemplate,
  adminDeleteTemplate,
  adminReviewSubscriptionRequest,
  adminUpdatePaymentStatus,
  adminUpdateUser,
  listAllAIRequests,
  listAllDocumentsAdmin,
  listAllPayments,
  listAllSubscriptionRequests,
  listAllSubscriptions,
  listAllUsers,
  listAuditLogs,
  listDocumentTemplates,
  listPlans,
  upsertPlan,
  writeAuditLog,
} from '../lib/firestoreService.ts';
import {
  CATEGORY_LABELS,
  DEFAULT_PLANS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PLAN_LABELS,
  ROLE_LABELS,
  type AIRequestLog,
  type AuditLogRecord,
  type DocumentCategory,
  type DocumentRecord,
  type DocumentTemplate,
  type OfficialPlanId,
  type PaymentRecord,
  type PlanConfig,
  type SubscriptionRecord,
  type SubscriptionRequest,
  type UserProfile,
  type UserRole,
} from '../types/documind.ts';

type AdminTab = 'overview' | 'users' | 'plans' | 'payments' | 'templates' | 'ai_logs';

export function AdminPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [plans, setPlans] = useState<PlanConfig[]>(DEFAULT_PLANS);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [aiLogs, setAiLogs] = useState<AIRequestLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [editingPlan, setEditingPlan] = useState<PlanConfig | null>(null);
  const [newTemplate, setNewTemplate] = useState({
    title: '',
    category: 'professional' as DocumentCategory,
    description: '',
    tier: 'free' as OfficialPlanId,
    contentHtml: '<h2>Titre de section</h2><p>Contenu de modèle à personnaliser…</p>',
    active: true,
  });

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [
        uList,
        dList,
        pList,
        sList,
        payList,
        reqList,
        tplList,
        aiList,
        audList,
        aiStat,
      ] = await Promise.all([
        listAllUsers().catch(() => []),
        listAllDocumentsAdmin().catch(() => []),
        listPlans().catch(() => []),
        listAllSubscriptions().catch(() => []),
        listAllPayments().catch(() => []),
        listAllSubscriptionRequests().catch(() => []),
        listDocumentTemplates(true).catch(() => []),
        listAllAIRequests().catch(() => []),
        listAuditLogs().catch(() => []),
        fetchAiStatus().catch(() => null),
      ]);

      setUsers(uList);
      setDocuments(dList);
      if (pList.length > 0) {
        const merged = DEFAULT_PLANS.map((def) => {
          const remote = pList.find((r) => r.id === def.id);
          return remote ? { ...def, ...remote } : def;
        });
        setPlans(merged);
      } else {
        setPlans(DEFAULT_PLANS);
      }
      setSubscriptions(sList);
      setPayments(payList);
      setRequests(reqList);
      setTemplates(tplList);
      setAiLogs(aiList);
      setAuditLogs(audList);
      setAiStatus(aiStat);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const kpis = useMemo(() => {
    const activeUsers = users.filter((u) => !u.suspended).length;
    const activeSubs = subscriptions.filter((s) => s.status === 'active').length;
    const totalRevenue = payments
      .filter((p) => p.status === 'succeeded')
      .reduce((acc, p) => acc + p.amountFcfa, 0);
    const failedPayments = payments.filter((p) => p.status === 'failed').length;
    const totalAiCost = aiLogs.reduce((acc, l) => acc + (l.estimatedCostFcfa || 0), 0);
    const pendingRequests = requests.filter((r) => r.status === 'pending').length;

    return {
      totalUsers: users.length,
      activeUsers,
      totalDocs: documents.length,
      totalAiRequests: aiLogs.length,
      activeSubs,
      totalRevenue,
      failedPayments,
      totalAiCost,
      pendingRequests,
    };
  }, [users, documents, aiLogs, subscriptions, payments, requests]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.plan.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-16 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="font-display text-xl font-bold text-[#0A1128]">Accès réservé</h2>
        <p className="text-sm text-slate-600">
          Cette section est strictement réservée aux administrateurs vérifiés de DOCUMIND AI.
        </p>
      </div>
    );
  }

  const handleUserChange = async (
    target: UserProfile,
    updates: Partial<{
      role: UserRole;
      plan: UserProfile['plan'];
      suspended: boolean;
      aiQuotaLimit: number;
      docQuotaLimit: number;
    }>,
    actionLabel: string,
  ) => {
    if (!user) return;
    setBusyId(target.uid);
    try {
      await adminUpdateUser(target.uid, updates, target.email);
      await writeAuditLog({
        actorId: user.uid,
        actorEmail: user.email || '',
        action: actionLabel,
        targetType: 'user',
        targetId: target.uid,
        details: `${target.email} : ${JSON.stringify(updates)}`,
      });
      showToast(`Compte ${target.email} mis à jour.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur de mise à jour.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedDefaultPlans = async () => {
    if (!user) return;
    setBusyId('seed-plans');
    try {
      for (const p of DEFAULT_PLANS) {
        await upsertPlan({
          id: p.id,
          name: p.name,
          audience: p.audience,
          priceMonthlyFcfa: p.priceMonthlyFcfa,
          priceAnnualFcfa: p.priceAnnualFcfa,
          aiQuotaLimit: p.aiQuotaLimit,
          docQuotaLimit: p.docQuotaLimit,
          features: p.features,
          active: p.active,
        });
      }
      await writeAuditLog({
        actorId: user.uid,
        actorEmail: user.email || '',
        action: 'plans_seeded',
        targetType: 'plan',
        targetId: 'all',
        details: 'Initialisation des 4 offres officielles (Free, Personal, Pro, Business)',
      });
      showToast('Les 4 offres officielles ont été enregistrées dans la base.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible d’initialiser les offres.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPlan || !user) return;
    setBusyId(editingPlan.id);
    try {
      await upsertPlan({
        id: editingPlan.id,
        name: editingPlan.name,
        audience: editingPlan.audience,
        priceMonthlyFcfa: Number(editingPlan.priceMonthlyFcfa),
        priceAnnualFcfa: Number(editingPlan.priceAnnualFcfa),
        aiQuotaLimit: Number(editingPlan.aiQuotaLimit),
        docQuotaLimit: Number(editingPlan.docQuotaLimit),
        features: editingPlan.features,
        active: editingPlan.active,
      });
      await writeAuditLog({
        actorId: user.uid,
        actorEmail: user.email || '',
        action: 'plan_updated',
        targetType: 'plan',
        targetId: editingPlan.id,
        details: `${editingPlan.name} : ${editingPlan.priceMonthlyFcfa} FCFA/mois`,
      });
      showToast(`Offre ${editingPlan.name} mise à jour.`, 'success');
      setEditingPlan(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewRequest = async (req: SubscriptionRequest, decision: 'approved' | 'rejected') => {
    if (!user) return;
    setBusyId(req.id);
    try {
      const normalized =
        req.requestedPlan === 'student'
          ? 'personal'
          : req.requestedPlan === 'enterprise'
            ? 'business'
            : req.requestedPlan;
      const planDef = plans.find((p) => p.id === normalized);
      await adminReviewSubscriptionRequest({
        request: req,
        decision,
        adminUid: user.uid,
        adminEmail: user.email || '',
        aiQuotaLimit: planDef?.aiQuotaLimit,
        docQuotaLimit: planDef?.docQuotaLimit,
      });
      showToast(
        decision === 'approved'
          ? `Demande de ${req.userEmail} approuvée.`
          : `Demande de ${req.userEmail} refusée.`,
        'success',
      );
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur de traitement.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !newTemplate.title.trim()) return;
    setBusyId('new-tpl');
    try {
      const id = await adminCreateTemplate(newTemplate);
      await writeAuditLog({
        actorId: user.uid,
        actorEmail: user.email || '',
        action: 'template_created',
        targetType: 'documentTemplate',
        targetId: id,
        details: `${newTemplate.title} (${newTemplate.category})`,
      });
      setNewTemplate({
        title: '',
        category: 'professional',
        description: '',
        tier: 'free',
        contentHtml: '<h2>Titre de section</h2><p>Contenu de modèle à personnaliser…</p>',
        active: true,
      });
      showToast('Modèle ajouté.', 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de créer le modèle.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof Activity }> = [
    { id: 'overview', label: 'Vue d’ensemble', icon: Activity },
    { id: 'users', label: 'Utilisateurs', icon: Users },
    { id: 'plans', label: 'Offres & tarifs', icon: Layers },
    { id: 'payments', label: 'Paiements & demandes', icon: CreditCard },
    { id: 'templates', label: 'Modèles', icon: FileText },
    { id: 'ai_logs', label: 'IA & journaux', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1128]">
            Espace administrateur
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Pilotage des comptes, offres FCFA, paiements, modèles et consommation IA — données en direct.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0A1128] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0A1128]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
              {t.id === 'payments' && kpis.pendingRequests > 0 && (
                <span className="ml-0.5 font-mono tabular-nums text-[10px] opacity-80">
                  ({kpis.pendingRequests})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
          Chargement des données d’administration…
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Utilisateurs inscrits', value: kpis.totalUsers },
                  { label: 'Comptes actifs', value: kpis.activeUsers },
                  { label: 'Documents créés', value: kpis.totalDocs },
                  { label: 'Requêtes IA journalisées', value: kpis.totalAiRequests },
                  { label: 'Abonnements actifs', value: kpis.activeSubs },
                  { label: 'Demandes en attente', value: kpis.pendingRequests },
                  {
                    label: 'Revenus confirmés',
                    value: `${kpis.totalRevenue.toLocaleString('fr-FR')} FCFA`,
                  },
                  {
                    label: 'Échecs de paiement',
                    value: kpis.failedPayments,
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white border border-slate-200 rounded-xl p-5"
                  >
                    <p className="text-xs text-slate-500">{stat.label}</p>
                    <p className="font-display text-2xl font-bold text-[#0A1128] mt-1 tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0A1128]">
                    Coût IA estimé (journalisé)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Basé sur les appels enregistrés dans la collection aiRequests.
                  </p>
                </div>
                <p className="font-mono text-lg font-bold text-[#2563EB] tabular-nums">
                  {kpis.totalAiCost.toLocaleString('fr-FR')} FCFA
                </p>
              </div>
            </div>
          )}

          {/* USERS */}
          {tab === 'users' && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Rechercher par nom, e-mail ou offre…"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  {filteredUsers.length} utilisateur(s)
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[780px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-2 font-medium">Utilisateur</th>
                      <th className="pb-2 font-medium">Rôle</th>
                      <th className="pb-2 font-medium">Offre</th>
                      <th className="pb-2 font-medium">Quotas IA</th>
                      <th className="pb-2 font-medium">Statut</th>
                      <th className="pb-2 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-3">
                          <p className="font-medium text-[#0A1128]">{u.displayName}</p>
                          <p className="text-[11px] text-slate-500">{u.email}</p>
                        </td>
                        <td className="py-3">
                          {isPrimaryAdminEmail(u.email) ? (
                            <span className="inline-block px-2 py-1 rounded-md bg-blue-50 text-[#1D4ED8] text-xs font-semibold">
                              Administrateur (principal)
                            </span>
                          ) : (
                            <select
                              disabled={busyId === u.uid}
                              value={u.role === 'admin' ? 'user' : u.role}
                              onChange={(e) =>
                                void handleUserChange(
                                  u,
                                  { role: e.target.value as UserRole },
                                  'user_role_changed',
                                )
                              }
                              className="px-2 py-1 border border-slate-300 rounded-md bg-white text-xs"
                            >
                              {Object.entries(ROLE_LABELS)
                                .filter(([k]) => k !== 'admin')
                                .map(([k, v]) => (
                                  <option key={k} value={k}>
                                    {v}
                                  </option>
                                ))}
                            </select>
                          )}
                        </td>
                        <td className="py-3">
                          {isPrimaryAdminEmail(u.email) ? (
                            <span className="text-xs font-semibold text-emerald-700">Illimité</span>
                          ) : (
                            <select
                              disabled={busyId === u.uid}
                              value={
                                u.plan === 'student'
                                  ? 'personal'
                                  : u.plan === 'enterprise'
                                    ? 'business'
                                    : u.plan
                              }
                              onChange={(e) => {
                                const nextPlan = e.target.value as OfficialPlanId;
                                const def = plans.find((p) => p.id === nextPlan);
                                void handleUserChange(
                                  u,
                                  {
                                    plan: nextPlan,
                                    aiQuotaLimit: def?.aiQuotaLimit ?? 25,
                                    docQuotaLimit: def?.docQuotaLimit ?? 20,
                                  },
                                  'user_plan_changed',
                                );
                              }}
                              className="px-2 py-1 border border-slate-300 rounded-md bg-white text-xs"
                            >
                              <option value="free">Free</option>
                              <option value="personal">Personal</option>
                              <option value="pro">Pro</option>
                              <option value="business">Business</option>
                            </select>
                          )}
                        </td>
                        <td className="py-3 font-mono tabular-nums text-slate-700">
                          {isPrimaryAdminEmail(u.email) ? 'Illimité' : `${u.aiUsedThisMonth} / ${u.aiQuotaLimit}`}
                        </td>
                        <td className="py-3">
                          {u.suspended ? (
                            <span className="text-red-700 font-medium">Suspendu</span>
                          ) : u.accountDeletionRequested ? (
                            <span className="text-amber-700 font-medium">Suppression demandée</span>
                          ) : (
                            <span className="text-emerald-700 font-medium">Actif</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            disabled={busyId === u.uid || u.uid === user?.uid || isPrimaryAdminEmail(u.email)}
                            onClick={() =>
                              void handleUserChange(
                                u,
                                { suspended: !u.suspended },
                                u.suspended ? 'user_unsuspended' : 'user_suspended',
                              )
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer disabled:opacity-40 ${
                              u.suspended
                                ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                : 'border-red-200 text-red-700 hover:bg-red-50'
                            }`}
                          >
                            <Ban className="w-3 h-3" />
                            {u.suspended ? 'Réactiver' : 'Suspendre'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PLANS */}
          {tab === 'plans' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-600">
                  Les modifications enregistrées ici mettent immédiatement à jour la page Tarifs.
                </p>
                <button
                  type="button"
                  disabled={busyId === 'seed-plans'}
                  onClick={() => void handleSeedDefaultPlans()}
                  className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Initialiser / réinitialiser les 4 offres
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {plans.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0A1128]">{p.name}</h3>
                      <p className="text-xs text-slate-500 mt-1">{p.audience}</p>
                      <p className="font-display text-xl font-bold text-[#2563EB] mt-3 tabular-nums">
                        {p.priceMonthlyFcfa.toLocaleString('fr-FR')} FCFA / mois
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {p.priceAnnualFcfa.toLocaleString('fr-FR')} FCFA / an
                      </p>
                      <p className="text-xs text-slate-700 mt-3 tabular-nums">
                        {p.aiQuotaLimit} IA · {p.docQuotaLimit} docs
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingPlan({ ...p })}
                      className="w-full py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-[#0A1128] rounded-lg cursor-pointer"
                    >
                      Modifier le tarif &amp; quotas
                    </button>
                  </div>
                ))}
              </div>

              {editingPlan && (
                <form
                  onSubmit={handleSavePlan}
                  className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-[#0A1128]">
                      Modifier l’offre {editingPlan.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingPlan(null)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Prix mensuel (FCFA)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingPlan.priceMonthlyFcfa}
                        onChange={(e) =>
                          setEditingPlan({
                            ...editingPlan,
                            priceMonthlyFcfa: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Prix annuel (FCFA)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingPlan.priceAnnualFcfa}
                        onChange={(e) =>
                          setEditingPlan({
                            ...editingPlan,
                            priceAnnualFcfa: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Quota IA / mois
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingPlan.aiQuotaLimit}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, aiQuotaLimit: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Limite documents
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingPlan.docQuotaLimit}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, docQuotaLimit: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busyId === editingPlan.id}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Enregistrer l’offre
                  </button>
                </form>
              )}
            </div>
          )}

          {/* PAYMENTS & REQUESTS */}
          {tab === 'payments' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
                <h3 className="font-display text-sm font-bold text-[#0A1128] mb-3">
                  Demandes d’abonnement
                </h3>
                {requests.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucune demande enregistrée.</p>
                ) : (
                  <table className="w-full text-left text-xs min-w-[680px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="pb-2 font-medium">Utilisateur</th>
                        <th className="pb-2 font-medium">Offre</th>
                        <th className="pb-2 font-medium">Moyen / Tél</th>
                        <th className="pb-2 font-medium">Statut</th>
                        <th className="pb-2 font-medium text-right">Décision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {requests.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 text-[#0A1128]">{r.userEmail}</td>
                          <td className="py-2.5 font-medium">
                            {PLAN_LABELS[r.requestedPlan]} ·{' '}
                            {r.billingCycle === 'monthly' ? 'Mensuel' : 'Annuel'}
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {PAYMENT_METHOD_LABELS[r.paymentPreference]} {r.phone ? `· ${r.phone}` : ''}
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {r.status === 'pending'
                              ? 'En attente'
                              : r.status === 'approved'
                                ? 'Approuvée'
                                : 'Refusée'}
                          </td>
                          <td className="py-2.5 text-right">
                            {r.status === 'pending' && (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyId === r.id}
                                  onClick={() => void handleReviewRequest(r, 'approved')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium cursor-pointer"
                                >
                                  <Check className="w-3 h-3" /> Approuver
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === r.id}
                                  onClick={() => void handleReviewRequest(r, 'rejected')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-medium cursor-pointer"
                                >
                                  <X className="w-3 h-3" /> Refuser
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
                <h3 className="font-display text-sm font-bold text-[#0A1128] mb-3">
                  Transactions de paiement
                </h3>
                {payments.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucune transaction enregistrée.</p>
                ) : (
                  <table className="w-full text-left text-xs min-w-[740px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="pb-2 font-medium">Référence</th>
                        <th className="pb-2 font-medium">Utilisateur</th>
                        <th className="pb-2 font-medium">Montant</th>
                        <th className="pb-2 font-medium">Moyen / Prestataire</th>
                        <th className="pb-2 font-medium">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 font-mono text-[11px]">{p.txRef}</td>
                          <td className="py-2.5">{p.userEmail}</td>
                          <td className="py-2.5 tabular-nums font-medium">
                            {p.amountFcfa.toLocaleString('fr-FR')} FCFA
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {PAYMENT_METHOD_LABELS[p.method]} · {p.provider}
                          </td>
                          <td className="py-2.5">
                            <select
                              value={p.status}
                              onChange={async (e) => {
                                const next = e.target.value as PaymentRecord['status'];
                                await adminUpdatePaymentStatus(p.id, next);
                                showToast('Statut de transaction mis à jour.', 'success');
                                await loadAll();
                              }}
                              className="px-2 py-1 border border-slate-300 rounded-md bg-white text-xs"
                            >
                              {(['pending', 'succeeded', 'failed', 'refunded', 'expired'] as const).map(
                                (st) => (
                                  <option key={st} value={st}>
                                    {PAYMENT_STATUS_LABELS[st]}
                                  </option>
                                ),
                              )}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* TEMPLATES */}
          {tab === 'templates' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleCreateTemplate}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <h3 className="font-display text-sm font-bold text-[#0A1128]">
                  Ajouter un modèle documentaire
                </h3>
                <input
                  type="text"
                  required
                  placeholder="Titre du modèle"
                  value={newTemplate.title}
                  onChange={(e) => setNewTemplate({ ...newTemplate, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newTemplate.category}
                    onChange={(e) =>
                      setNewTemplate({
                        ...newTemplate,
                        category: e.target.value as DocumentCategory,
                      })
                    }
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newTemplate.tier}
                    onChange={(e) =>
                      setNewTemplate({ ...newTemplate, tier: e.target.value as OfficialPlanId })
                    }
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="free">Free</option>
                    <option value="personal">Personal</option>
                    <option value="pro">Pro</option>
                    <option value="business">Business</option>
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="Courte description"
                  value={newTemplate.description}
                  onChange={(e) => setNewTemplate({ ...newTemplate, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <textarea
                  rows={4}
                  value={newTemplate.contentHtml}
                  onChange={(e) => setNewTemplate({ ...newTemplate, contentHtml: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={busyId === 'new-tpl'}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Créer le modèle
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-[#0A1128]">
                  Modèles enregistrés ({templates.length})
                </h3>
                {templates.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun modèle personnalisé enregistré.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {templates.map((tpl) => (
                      <div key={tpl.id} className="py-3 flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#0A1128]">{tpl.title}</p>
                          <p className="text-xs text-slate-500">
                            {CATEGORY_LABELS[tpl.category]} · Offre {PLAN_LABELS[tpl.tier]} ·{' '}
                            {tpl.active ? 'Actif' : 'Inactif'}
                          </p>
                          {tpl.description && (
                            <p className="text-xs text-slate-600 mt-0.5">{tpl.description}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminDeleteTemplate(tpl.id);
                            showToast('Modèle supprimé.', 'success');
                            await loadAll();
                          }}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          aria-label="Supprimer le modèle"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AI & AUDIT LOGS */}
          {tab === 'ai_logs' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#0A1128]">
                  Configuration du fournisseur IA (lecture seule, aucune clé exposée)
                </h3>
                {aiStatus ? (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-700 pt-1">
                    <span>
                      Fournisseur : <strong>{aiStatus.provider}</strong>
                    </span>
                    <span>
                      Modèle actif : <strong className="font-mono">{aiStatus.model}</strong>
                    </span>
                    <span>
                      État :{' '}
                      <strong
                        className={
                          aiStatus.keyConfigured ? 'text-emerald-700' : 'text-amber-700'
                        }
                      >
                        {aiStatus.keyConfigured ? 'Configuré' : 'Clé manquante'}
                      </strong>
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Statut IA momentanément indisponible.</p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
                <h3 className="font-display text-sm font-bold text-[#0A1128] mb-3">
                  Journal des requêtes IA ({aiLogs.length})
                </h3>
                {aiLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucune requête IA journalisée pour le moment.</p>
                ) : (
                  <table className="w-full text-left text-xs min-w-[680px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="pb-2 font-medium">Module</th>
                        <th className="pb-2 font-medium">Modèle</th>
                        <th className="pb-2 font-medium">Statut</th>
                        <th className="pb-2 font-medium">Coût estimé</th>
                        <th className="pb-2 font-medium">Erreur</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {aiLogs.map((l) => (
                        <tr key={l.id}>
                          <td className="py-2 font-medium">{l.operationType}</td>
                          <td className="py-2 font-mono text-[11px]">{l.model}</td>
                          <td className="py-2">{l.status}</td>
                          <td className="py-2 tabular-nums">{l.estimatedCostFcfa} FCFA</td>
                          <td className="py-2 text-slate-500 truncate max-w-[240px]">
                            {l.errorMessage || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
                <h3 className="font-display text-sm font-bold text-[#0A1128] mb-3">
                  Journal d’audit ({auditLogs.length})
                </h3>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucune action d’audit enregistrée.</p>
                ) : (
                  <table className="w-full text-left text-xs min-w-[680px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="pb-2 font-medium">Acteur</th>
                        <th className="pb-2 font-medium">Action</th>
                        <th className="pb-2 font-medium">Cible</th>
                        <th className="pb-2 font-medium">Détails</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((a) => (
                        <tr key={a.id}>
                          <td className="py-2 text-slate-700">{a.actorEmail}</td>
                          <td className="py-2 font-mono text-[11px]">{a.action}</td>
                          <td className="py-2 text-slate-600">{a.targetType}</td>
                          <td className="py-2 text-slate-500 truncate max-w-[300px]">
                            {a.details}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
