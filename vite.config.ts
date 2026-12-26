import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Only the public Supabase URL and publishable/anon key reach the frontend.
// The server secret/service-role key is intentionally never read here.
function publicSupabaseKey(value: string): string {
  if (value.startsWith('sb_publishable_')) return value;
  try {
    const payload = JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString('utf8'));
    if (payload.role === 'anon') return value;
  } catch { /* Missing or invalid public key. */ }
  return '';
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), [
    'VITE_', 'NEXT_PUBLIC_', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'FIXED_AD_PRICE'
  ]);
  const url = env.VITE_SUPABASE_URL || env.SUPABASE_URL || '';
  const key = publicSupabaseKey(env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || '');
  const price = env.VITE_AD_PRICE || env.FIXED_AD_PRICE || '1';

  return {
    plugins: [react(), tailwindcss()],
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(key),
      'import.meta.env.VITE_AD_PRICE': JSON.stringify(price),
    },
  };
});
