import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, KeyRound, MonitorSmartphone, Pencil, Plus, ShieldCheck, ShieldOff, UserCheck, UserX } from 'lucide-react';
import { formatDate } from '@aube/ui';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { useMe } from '../../lib/me';
import { Badge, Empty, ErrorState, Field, Loading, Modal, useToast } from '../../components/ui';

interface Account {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  enabled: boolean;
  createdAt: string | null;
  totpConfigured: boolean;
  pendingSetup: boolean;
  lastLoginAt: string | null;
}

/* ---------------------------------------------------------------- my account (every admin) */
export function MyAccount() {
  const { t } = useI18n();
  const me = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({ firstName: '', lastName: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (me.data) setForm({ firstName: me.data.firstName ?? '', lastName: me.data.lastName ?? '' });
  }, [me.data]);
  if (!me.data) return <Loading />;
  const m = me.data;
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <section className="adz-card p-6">
        <h2 className="mb-1 text-lg">{t('معلوماتي', 'Mes informations')}</h2>
        <p className="mb-5 text-sm text-slate">{t('الاسم الظاهر في السجل وفي الطلبات المعينة لك.', 'Nom affiché dans le journal et sur les demandes qui vous sont assignées.')}</p>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field label={t('الاسم', 'Prénom')} required>
            <input className="adz-input" value={form.firstName} maxLength={60} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </Field>
          <Field label={t('اللقب', 'Nom')} required>
            <input className="adz-input" value={form.lastName} maxLength={60} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </Field>
        </div>
        <dl className="mb-5 grid gap-3 rounded-lg bg-mist p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate">{t('اسم المستخدم', 'Identifiant')}</dt>
            <dd className="ltr font-bold">{m.username || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate">{t('البريد الإلكتروني', 'E-mail')}</dt>
            <dd className="ltr font-bold">{m.email}</dd>
          </div>
        </dl>
        <button
          className="adz-btn adz-btn-primary"
          disabled={busy || !form.firstName.trim() || !form.lastName.trim()}
          onClick={async () => {
            setBusy(true);
            try {
              await api.patch('/admin/me/profile', form);
              toast.ok(t('تم الحفظ. يظهر الاسم الجديد بعد تسجيل الدخول القادم.', 'Enregistré. Le nouveau nom apparaît à la prochaine connexion.'));
              void qc.invalidateQueries({ queryKey: ['admins'] });
              void qc.invalidateQueries({ queryKey: ['me'] });
            } catch (e) {
              toast.error(e);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('حفظ', 'Enregistrer')}
        </button>
      </section>

      <section className="adz-card p-6">
        <h2 className="mb-1 text-lg">{t('الأمان', 'Sécurité')}</h2>
        <p className="mb-5 text-sm text-slate">{t('كلمة المرور والتحقق بخطوتين مُدارة عبر Keycloak.', 'Mot de passe et double authentification gérés par Keycloak.')}</p>
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-line p-4">
          <ShieldCheck className="mt-0.5 shrink-0 text-turquoise-text" size={20} />
          <div className="text-sm">
            <p className="font-bold">{t('التحقق بخطوتين مفعّل', 'Double authentification active')}</p>
            <p className="text-slate">{t('يُطلب الرمز فقط على متصفح جديد، ثم يُتذكر المتصفح لمدة 30 يوما.', 'Le code est demandé seulement sur un nouveau navigateur, mémorisé ensuite 30 jours.')}</p>
          </div>
        </div>
        <button
          className="adz-btn adz-btn-outline"
          onClick={async () => {
            if (!confirm(t('نسيان كل المتصفحات الموثوقة؟ سيُطلب الرمز في الدخول القادم على كل الأجهزة.', 'Oublier tous les navigateurs de confiance ? Le code sera demandé à la prochaine connexion sur chaque appareil.'))) return;
            try {
              await api.post('/admin/me/forget-browsers');
              toast.ok(t('تم نسيان المتصفحات الموثوقة.', 'Navigateurs de confiance oubliés.'));
            } catch (e) {
              toast.error(e);
            }
          }}
        >
          <MonitorSmartphone size={16} /> {t('نسيان متصفحاتي الموثوقة', 'Oublier mes navigateurs de confiance')}
        </button>
        <p className="mt-4 text-xs text-slate">{t('لتغيير كلمة المرور أو هاتف المصادقة، اطلب من مشرف آخر إعادة التعيين من قسم «المشرفون».', 'Pour changer de mot de passe ou de téléphone d’authentification, demandez une réinitialisation à un autre administrateur (section « Administrateurs »).')}</p>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- administrators (users.manage) */
export function Administrators() {
  const { t } = useI18n();
  const toast = useToast();
  const qc = useQueryClient();
  const me = useMe();
  const q = useQuery({ queryKey: ['accounts'], queryFn: () => api.get<Account[]>('/admin/accounts') });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [secret, setSecret] = useState<{ username: string; password: string } | null>(null);
  const [form, setForm] = useState({ username: '', email: '', firstName: '', lastName: '' });
  const [busy, setBusy] = useState(false);
  const mySub = me.data?.sub;
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['accounts'] });
    void qc.invalidateQueries({ queryKey: ['admins'] });
  };
  const action = async (a: Account, path: string, confirmText: string, ok: string, showPassword = false) => {
    if (!confirm(confirmText)) return;
    try {
      const r = await api.post<{ temporaryPassword?: string }>(`/admin/accounts/${a.id}/${path}`);
      if (showPassword && r?.temporaryPassword) setSecret({ username: a.username, password: r.temporaryPassword });
      toast.ok(ok);
      refresh();
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <section className="adz-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
        <div>
          <h2 className="text-lg">{t('المشرفون', 'Administrateurs')}</h2>
          <p className="text-sm text-slate">{t('كل حساب شخصي ومسجل في السجل. صلاحيات متطابقة لكل المشرفين.', 'Chaque compte est personnel et tracé. Droits identiques pour tous les administrateurs.')}</p>
        </div>
        <button
          className="adz-btn adz-btn-primary"
          onClick={() => {
            setForm({ username: '', email: '', firstName: '', lastName: '' });
            setCreating(true);
          }}
        >
          <Plus size={16} /> {t('حساب جديد', 'Nouveau compte')}
        </button>
      </div>
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : !q.data?.length ? (
        <Empty text={t('لا توجد حسابات.', 'Aucun compte.')} />
      ) : (
        <ul className="divide-y divide-line">
          {q.data.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-4 p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo text-sm font-extrabold text-white">
                {`${a.firstName[0] ?? ''}${a.lastName[0] ?? ''}`.toUpperCase() || a.username.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-[220px] flex-1">
                <p className="font-bold text-night">
                  {`${a.firstName} ${a.lastName}`.trim() || a.username}
                  {a.id === mySub && <span className="ms-2 text-xs font-medium text-slate">({t('أنت', 'vous')})</span>}
                </p>
                <p className="text-sm text-slate">
                  <span className="ltr">{a.username}</span> · <span className="ltr">{a.email}</span>
                </p>
                <p className="mt-1 text-xs text-slate">
                  {t('آخر دخول', 'Dernière connexion')}: <span className="ltr">{a.lastLoginAt ? formatDate(a.lastLoginAt, true) : '—'}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {!a.enabled ? <Badge tone="red">{t('معطّل', 'Désactivé')}</Badge> : a.pendingSetup ? <Badge tone="amber">{t('في انتظار الإعداد', 'Configuration en attente')}</Badge> : <Badge tone="green">{t('نشط', 'Actif')}</Badge>}
                {a.totpConfigured ? <Badge tone="turquoise">TOTP ✓</Badge> : <Badge tone="grey">{t('بدون TOTP', 'Sans TOTP')}</Badge>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button className="adz-btn adz-btn-outline adz-btn-sm" onClick={() => setEditing({ ...a })} title={t('تعديل', 'Modifier')}>
                  <Pencil size={14} />
                </button>
                <button
                  className="adz-btn adz-btn-outline adz-btn-sm"
                  title={t('كلمة مرور مؤقتة', 'Mot de passe temporaire')}
                  onClick={() => action(a, 'reset-password', t('إنشاء كلمة مرور مؤقتة جديدة لهذا الحساب؟', 'Générer un nouveau mot de passe temporaire ?'), t('تم إنشاء كلمة مرور مؤقتة.', 'Mot de passe temporaire généré.'), true)}
                >
                  <KeyRound size={14} />
                </button>
                <button
                  className="adz-btn adz-btn-outline adz-btn-sm"
                  title={t('إعادة تعيين التحقق بخطوتين', 'Réinitialiser la double authentification')}
                  onClick={() => action(a, 'reset-totp', t('حذف هاتف المصادقة؟ سيضبطه المستخدم من جديد في الدخول القادم (بعد التحقق من هويته).', 'Supprimer le téléphone d’authentification ? L’utilisateur le reconfigurera à la prochaine connexion (après vérification d’identité).'), t('تمت إعادة التعيين.', 'Réinitialisé.'))}
                >
                  <ShieldOff size={14} />
                </button>
                <button
                  className="adz-btn adz-btn-outline adz-btn-sm"
                  title={t('نسيان المتصفحات الموثوقة', 'Oublier les navigateurs de confiance')}
                  onClick={() => action(a, 'forget-browsers', t('سيُطلب الرمز من هذا الحساب على كل الأجهزة.', 'Le code sera redemandé à ce compte sur tous les appareils.'), t('تم.', 'Fait.'))}
                >
                  <MonitorSmartphone size={14} />
                </button>
                {a.id !== mySub &&
                  (a.enabled ? (
                    <button
                      className="adz-btn adz-btn-outline adz-btn-sm text-danger"
                      title={t('تعطيل', 'Désactiver')}
                      onClick={() => action(a, 'disable', t('تعطيل الحساب وإنهاء كل جلساته فورا؟', 'Désactiver le compte et fermer toutes ses sessions ?'), t('تم تعطيل الحساب.', 'Compte désactivé.'))}
                    >
                      <UserX size={14} />
                    </button>
                  ) : (
                    <button className="adz-btn adz-btn-outline adz-btn-sm" title={t('تفعيل', 'Réactiver')} onClick={() => action(a, 'enable', t('إعادة تفعيل الحساب؟', 'Réactiver le compte ?'), t('تم التفعيل.', 'Compte réactivé.'))}>
                      <UserCheck size={14} />
                    </button>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title={t('حساب مشرف جديد', 'Nouveau compte administrateur')}
        footer={
          <>
            <button className="adz-btn adz-btn-outline" onClick={() => setCreating(false)}>
              {t('إلغاء', 'Annuler')}
            </button>
            <button
              className="adz-btn adz-btn-primary"
              disabled={busy || !/^[a-z0-9._-]{3,40}$/.test(form.username) || !/^\S+@\S+\.\S+$/.test(form.email) || !form.firstName.trim() || !form.lastName.trim()}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await api.post<{ username: string; temporaryPassword: string }>('/admin/accounts', form);
                  setCreating(false);
                  setSecret({ username: r.username, password: r.temporaryPassword });
                  refresh();
                } catch (e) {
                  toast.error(e);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t('إنشاء الحساب', 'Créer le compte')}
            </button>
          </>
        }
      >
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field label={t('الاسم', 'Prénom')} required>
            <input className="adz-input" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </Field>
          <Field label={t('اللقب', 'Nom')} required>
            <input className="adz-input" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </Field>
        </div>
        <Field label={t('اسم المستخدم', 'Identifiant')} required hint={t('حروف لاتينية صغيرة وأرقام و . _ -', 'minuscules, chiffres, . _ -')}>
          <input className="adz-input" dir="ltr" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} />
        </Field>
        <Field label={t('البريد الإلكتروني', 'E-mail')} required>
          <input className="adz-input" dir="ltr" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <p className="rounded-lg bg-indigo-soft p-3 text-sm text-indigo">
          {t('سيظهر لك كلمة مرور مؤقتة مرة واحدة. في الدخول الأول يختار المستخدم كلمة مروره ويضبط التحقق بخطوتين.', 'Un mot de passe temporaire s’affichera une seule fois. À la première connexion, l’utilisateur choisit son mot de passe et configure la double authentification.')}
        </p>
      </Modal>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={t('تعديل الحساب', 'Modifier le compte')}
        footer={
          <button
            className="adz-btn adz-btn-primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api.patch(`/admin/accounts/${editing!.id}`, { firstName: editing!.firstName, lastName: editing!.lastName, email: editing!.email });
                toast.ok();
                setEditing(null);
                refresh();
              } catch (e) {
                toast.error(e);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('حفظ', 'Enregistrer')}
          </button>
        }
      >
        {editing && (
          <>
            <p className="ltr mb-3 text-sm font-bold text-slate">{editing.username}</p>
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Field label={t('الاسم', 'Prénom')}>
                <input className="adz-input" value={editing.firstName} onChange={(e) => setEditing({ ...editing, firstName: e.target.value })} />
              </Field>
              <Field label={t('اللقب', 'Nom')}>
                <input className="adz-input" value={editing.lastName} onChange={(e) => setEditing({ ...editing, lastName: e.target.value })} />
              </Field>
            </div>
            <Field label={t('البريد الإلكتروني', 'E-mail')}>
              <input className="adz-input" dir="ltr" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
            </Field>
          </>
        )}
      </Modal>

      <Modal open={!!secret} onClose={() => setSecret(null)} title={t('كلمة المرور المؤقتة', 'Mot de passe temporaire')}>
        {secret && (
          <>
            <p className="mb-3 text-sm text-slate">{t('أعطها للمستخدم بطريقة آمنة (مباشرة أو بالهاتف). لن تظهر مرة أخرى.', 'Transmettez-le de façon sûre (en main propre ou par téléphone). Il ne sera plus affiché.')}</p>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-mist p-4">
              <div className="flex-1">
                <p className="text-xs text-slate">{secret.username}</p>
                <p className="ltr font-mono text-xl font-extrabold tracking-wider text-indigo">{secret.password}</p>
              </div>
              <button
                className="adz-btn adz-btn-outline adz-btn-sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(secret.password);
                  toast.ok(t('تم النسخ', 'Copié'));
                }}
              >
                <Copy size={14} />
              </button>
            </div>
          </>
        )}
      </Modal>
    </section>
  );
}
