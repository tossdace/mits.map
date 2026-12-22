// Both values are public by design (Supabase: Project Settings > API).
// Never put the service_role / secret key here.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const EMAIL_DOMAIN = '@mgits.ac.in';
