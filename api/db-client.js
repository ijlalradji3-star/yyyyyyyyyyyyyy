import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !secret) {
  throw new Error('Configuration serveur manquante : SUPABASE_URL et SUPABASE_SECRET_KEY sont obligatoires.');
}
const supabase = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
export default supabase;
