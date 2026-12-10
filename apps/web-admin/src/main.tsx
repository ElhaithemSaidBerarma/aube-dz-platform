import './styles.css';
import { StrictMode, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider, useNavigate } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { completeLogin, getUser, login, onUser } from './lib/auth';
import { I18nProvider, useI18n } from './lib/i18n';
import { ApiError } from './lib/api';
import { Loading, ToastProvider } from './components/ui';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { SubmissionsList } from './pages/SubmissionsList';
import { SubmissionDetail } from './pages/SubmissionDetail';
import { AuditLog } from './pages/AuditLog';
import { Profile, NotFound, Forbidden } from './pages/Misc';
import { PagesList } from './pages/cms/PagesList';
import { MediaLibrary } from './pages/cms/MediaLibrary';
import { SiteSettingsPage } from './pages/cms/SiteSettings';
import { FormsList } from './pages/forms/FormsList';

// Heavy editors are split into their own chunks.
const PageEditor = lazy(() => import('./pages/cms/PageEditor'));
const FormBuilder = lazy(() => import('./pages/forms/FormBuilder'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: (n, e) => !(e instanceof ApiError && [401, 403, 404].includes(e.status)) && n < 2, refetchOnWindowFocus: false },
  },
});

let callbackOnce: Promise<string> | null = null;
function Callback() {
  const nav = useNavigate();
  const [err, setErr] = useState(false);
  useEffect(() => {
    (callbackOnce ??= completeLogin())
      .then((to) => nav(to, { replace: true }))
      .catch(() => setErr(true));
  }, [nav]);
  return err ? (
    <div className="p-10 text-center">
      <button className="adz-btn adz-btn-primary" onClick={() => void login()}>
        Connexion / تسجيل الدخول
      </button>
    </div>
  ) : (
    <Loading />
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const [user, setUser] = useState(getUser());
  useEffect(() => onUser(setUser), []);
  useEffect(() => {
    if (!user) void login();
  }, [user]);
  return user ? <>{children}</> : <Loading />;
}

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Loading />}>{children}</Suspense>;
}

function ErrorBoundaryPage() {
  const { t } = useI18n();
  return (
    <div className="p-10 text-center">
      <h1 className="text-2xl">{t('حدث خطأ', 'Une erreur est survenue')}</h1>
      <a className="adz-btn adz-btn-primary mt-6" href="/admin/">
        {t('العودة', 'Retour')}
      </a>
    </div>
  );
}

const router = createBrowserRouter(
  [
    { path: '/callback', element: <Callback /> },
    {
      path: '/',
      element: (
        <RequireAuth>
          <Layout />
        </RequireAuth>
      ),
      errorElement: <ErrorBoundaryPage />,
      children: [
        { index: true, element: <Dashboard /> },
        { path: 'submissions', element: <SubmissionsList /> },
        { path: 'submissions/:id', element: <SubmissionDetail /> },
        { path: 'audit', element: <AuditLog /> },
        { path: 'pages', element: <PagesList /> },
        { path: 'pages/:id', element: <Lazy><PageEditor /></Lazy> },
        { path: 'media', element: <MediaLibrary /> },
        { path: 'settings', element: <SiteSettingsPage /> },
        { path: 'forms', element: <FormsList /> },
        { path: 'forms/:id', element: <Lazy><FormBuilder /></Lazy> },
        { path: 'profile', element: <Profile /> },
        { path: 'forbidden', element: <Forbidden /> },
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  { basename: '/admin' },
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </QueryClientProvider>
    </I18nProvider>
  </StrictMode>,
);
