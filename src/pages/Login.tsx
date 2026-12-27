import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { LogIn, ShieldCheck } from 'lucide-react';
import supabase from '../lib/supabase';
import { signInWithGoogle } from '../lib/googleAuth';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export default function Login() {
  const { user, loading } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] || '').has('auth_error') ? 'Connexion interrompue ou lien expiré. Réessayez.' : '');

  if (!loading && user) return <Navigate to="/" replace />;

  const googleSignIn = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion Google impossible.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Renseignez votre e-mail et votre mot de passe.');
      return;
    }
    setBusy(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) throw authError;
      push('Connexion réussie. Bienvenue !', 'success');
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <div className="card animate-fade-up p-7">
        <div className="mb-6 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent-2 text-black">
            <LogIn size={22} />
          </span>
          <h1 className="mt-4 text-2xl font-black">Connexion</h1>
          <p className="mt-1 text-sm text-muted">Accédez à votre espace EscortHub.</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="field-label">Adresse e-mail</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.com"
              autoComplete="email"
              className="input"
            />
          </label>
          <label className="block">
            <span className="field-label">Mot de passe</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Votre mot de passe"
              autoComplete="current-password"
              className="input"
            />
          </label>

          {error ? (
            <p className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
              {error}
            </p>
          ) : null}

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-widest text-muted">
          <span className="h-px flex-1 bg-line" />
          ou
          <span className="h-px flex-1 bg-line" />
        </div>

        <button type="button" onClick={googleSignIn} disabled={busy} className="btn-secondary w-full">
          <ShieldCheck size={15} /> Se connecter avec Google
        </button>

        <p className="mt-5 text-center text-sm text-muted">
          Pas de compte ?{' '}
          <Link to="/inscription" className="font-semibold text-accent hover:underline">
            Créer un compte
          </Link>
        </p>


      </div>
    </section>
  );
}
