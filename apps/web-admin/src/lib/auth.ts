import { InMemoryWebStorage, UserManager, WebStorageStateStore, type User } from 'oidc-client-ts';

/** Keycloak Authorization Code + PKCE, public client, tokens kept in memory only (technical/03 §3.5). */
const issuer = (import.meta.env.VITE_KEYCLOAK_ISSUER as string | undefined) ?? 'http://localhost:8080/realms/aube-dz';
const base = `${window.location.origin}/admin`;

export const userManager = new UserManager({
  authority: issuer,
  client_id: (import.meta.env.VITE_KEYCLOAK_CLIENT_ID as string | undefined) ?? 'aube-admin-web',
  redirect_uri: `${base}/callback`,
  post_logout_redirect_uri: `${base}/`,
  response_type: 'code',
  scope: 'openid profile email',
  userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
  stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
  automaticSilentRenew: true,
  monitorSession: false,
  loadUserInfo: false,
});

let current: User | null = null;
const listeners = new Set<(u: User | null) => void>();
const emit = () => listeners.forEach((l) => l(current));

userManager.events.addUserLoaded((u) => {
  current = u;
  emit();
});
userManager.events.addUserUnloaded(() => {
  current = null;
  emit();
});
userManager.events.addSilentRenewError(() => {
  // Keycloak session ended (30 min idle / 10 h max / admin disabled): log in again, keep the URL.
  void login();
});

export function onUser(fn: (u: User | null) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const getUser = () => current;
export const accessToken = () => current?.access_token ?? null;

export async function login() {
  const returnTo = window.location.pathname + window.location.search;
  await userManager.signinRedirect({ state: { returnTo } });
}

export async function completeLogin(): Promise<string> {
  const u = await userManager.signinRedirectCallback();
  current = u;
  emit();
  return ((u.state as { returnTo?: string } | undefined)?.returnTo ?? '/admin/').replace(/^\/admin/, '') || '/';
}

export async function logout() {
  const idToken = current?.id_token;
  current = null;
  await userManager.removeUser();
  await userManager.signoutRedirect({ id_token_hint: idToken });
}

export async function refreshIfNeeded() {
  if (current && current.expires_in !== undefined && current.expires_in < 30) {
    try {
      current = await userManager.signinSilent();
    } catch {
      await login();
    }
  }
}
