import supabase from './supabase';

// Use Supabase's own OAuth flow. No proxy, popup, or token transfer between windows.
export async function signInWithGoogle() {
  const url = new URL('/auth/v1/settings', import.meta.env.VITE_SUPABASE_URL as string);
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
  let response: Response;
  try {
    response = await fetch(url, { headers: { apikey: key }, cache: 'no-store' });
  } catch {
    throw new Error('Impossible de vérifier la connexion Google. Réessayez plus tard.');
  }
  if (!response.ok) throw new Error('Impossible de vérifier la connexion Google. Réessayez plus tard.');
  const settings = await response.json() as { external?: { google?: boolean } };
  if (settings.external?.google !== true) {
    throw new Error('La connexion Google n’est pas encore activée. Utilisez votre adresse e-mail et votre mot de passe.');
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + '/',
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw new Error('Impossible de démarrer la connexion Google. Réessayez plus tard.');
}

// Handle provider errors without leaving raw OAuth parameters in a hash-router route.
export function handleGoogleRedirect() {
  const query = new URLSearchParams(window.location.search);
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  if (query.has('error') || query.has('error_code') || fragment.has('error') || fragment.has('error_code')) {
    window.history.replaceState(null, '', window.location.pathname + '#/connexion?auth_error=1');
  }
}
