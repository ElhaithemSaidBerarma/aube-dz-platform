import clsx from 'clsx';
import { NavLink, Outlet } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { LayoutDashboard, Inbox, FileText, Image, Settings, ListChecks, History, LogOut, Lock, Menu } from 'lucide-react';
import { useState } from 'react';
import { InternalTag } from '@aube/ui';
import { api } from '../lib/api';
import { logout } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { useMe } from '../lib/me';

export function Layout() {
  const { lang, setLang, t } = useI18n();
  const me = useMe();
  const [open, setOpen] = useState(false);
  const newCount = useQuery({ queryKey: ['submissions', 'new-count'], queryFn: () => api.get<{ total: number }>('/admin/submissions?status=NEW&pageSize=25'), refetchInterval: 60_000 });
  const has = (p: string) => me.data?.permissions.includes(p as never);

  const item = (to: string, icon: React.ReactNode, label: string, badge?: number) => (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={() => setOpen(false)}
      className={({ isActive }) => clsx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold transition-colors', isActive ? 'bg-turquoise text-night' : 'text-white/85 hover:bg-white/10')}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {!!badge && <span className="ltr rounded-full bg-night px-2 py-0.5 text-xs text-turquoise">{badge}</span>}
    </NavLink>
  );
  const section = (label: string) => <p className="mt-6 mb-2 px-3 text-xs font-bold text-lilac">{label}</p>;
  const initials = (me.data?.displayName ?? '?')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

  return (
    <div className="flex min-h-screen bg-mist">
      <aside className={clsx('fixed inset-y-0 start-0 z-50 flex w-[260px] flex-col bg-indigo px-4 py-5 text-white transition-transform lg:static', open ? 'translate-x-0' : 'max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full')}>
        <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-5">
          <img src="/admin/logo_fr_neg.svg" alt="AUBE DZ" className="h-8 w-auto" />
          <span className="rounded-full bg-night px-2.5 py-1 text-[11px] font-extrabold text-turquoise">ADMIN</span>
        </div>
        <nav className="flex-1 overflow-y-auto" aria-label={t('القائمة', 'Navigation')}>
          {item('/', <LayoutDashboard size={18} />, t('لوحة القيادة', 'Tableau de bord'))}
          {item('/submissions', <Inbox size={18} />, t('الطلبات والملفات', 'Demandes'), newCount.data?.total)}
          {(has('cms.edit') || has('settings.manage')) && section(t('الموقع الإلكتروني', 'Site web'))}
          {has('cms.edit') && item('/pages', <FileText size={18} />, t('الصفحات', 'Pages'))}
          {has('cms.edit') && item('/media', <Image size={18} />, t('مكتبة الوسائط', 'Médiathèque'))}
          {has('settings.manage') && item('/settings', <Settings size={18} />, t('الإعدادات', 'Paramètres'))}
          {section(t('النماذج والتدقيق', 'Formulaires & audit'))}
          {has('forms.edit') && item('/forms', <ListChecks size={18} />, t('النماذج والفئات', 'Formulaires & catégories'))}
          {has('audit.read') && item('/audit', <History size={18} />, t('سجل التدقيق', "Journal d'audit"))}
        </nav>
        <div className="mt-4 rounded-lg bg-night/70 p-3 text-center text-[11px] font-bold text-turquoise-light">
          <Lock size={14} className="mb-1 inline" /> {t('داخلي — فريق AUBE DZ فقط', 'Interne — équipe AUBE DZ uniquement')}
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-night/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 border-b border-line bg-white px-4 md:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-md border border-line p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="menu">
              <Menu size={18} />
            </button>
            <InternalTag lang={lang} />
          </div>
          <div className="flex items-center gap-3">
            <div className="flex rounded-lg border border-line bg-mist p-0.5">
              {(['ar', 'fr'] as const).map((l) => (
                <button key={l} onClick={() => setLang(l)} className={clsx('rounded-md px-2.5 py-1 text-xs font-extrabold', lang === l ? 'bg-indigo text-white' : 'text-slate')}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
            <NavLink to="/profile" className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-indigo text-sm font-extrabold text-white">{initials}</span>
              <span className="hidden text-sm font-bold text-night md:block">{me.data?.displayName}</span>
            </NavLink>
            <button onClick={() => void logout()} className="rounded-md p-2 text-slate hover:bg-mist" title={t('تسجيل الخروج', 'Se déconnecter')} aria-label={t('تسجيل الخروج', 'Se déconnecter')}>
              <LogOut size={18} className="rtl:scale-x-[-1]" />
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
