import { Link } from 'react-router';
import { ShieldOff, SearchX } from 'lucide-react';
import { logout } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/me';
import { Loading, PageHeader } from '../components/ui';

export function Profile() {
  const { t } = useI18n();
  const me = useMe();
  if (!me.data) return <Loading />;
  return (
    <div className="max-w-2xl">
      <PageHeader title={t('الملف الشخصي', 'Mon profil')} />
      <div className="adz-card p-6">
        <p className="text-xl font-extrabold text-indigo">{me.data.displayName}</p>
        <p className="ltr text-start text-slate">{me.data.email}</p>
        <p className="mt-4 text-sm font-bold">{t('الدور', 'Rôle')}: admin</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {me.data.permissions.map((p) => (
            <span key={p} className="adz-chip ltr bg-indigo-soft text-indigo">
              {p}
            </span>
          ))}
        </div>
        <div className="mt-6 rounded-lg bg-mist p-4 text-sm text-slate">
          {t(
            'تُدار كلمة المرور والتحقق بخطوتين عبر Keycloak. في حال فقدان الهاتف، اتصل بالمشغل لإعادة التعيين بعد التحقق من الهوية.',
            "Le mot de passe et la double authentification sont gérés par Keycloak. En cas de perte du téléphone, contactez l'opérateur pour une réinitialisation après vérification.",
          )}
        </div>
        <button className="adz-btn adz-btn-outline mt-6" onClick={() => void logout()}>
          {t('تسجيل الخروج', 'Se déconnecter')}
        </button>
      </div>
    </div>
  );
}

export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <SearchX size={40} className="text-slate" />
      <h1 className="text-2xl">{t('الصفحة غير موجودة', 'Page introuvable')}</h1>
      <Link to="/" className="adz-btn adz-btn-primary mt-4">
        {t('لوحة القيادة', 'Tableau de bord')}
      </Link>
    </div>
  );
}

export function Forbidden() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <ShieldOff size={40} className="text-danger" />
      <h1 className="text-2xl">{t('ليست لديك صلاحية', "Vous n'avez pas l'autorisation")}</h1>
      <Link to="/" className="adz-btn adz-btn-primary mt-4">
        {t('لوحة القيادة', 'Tableau de bord')}
      </Link>
    </div>
  );
}
