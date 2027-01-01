import { createClient } from '@supabase/supabase-js';

import type { Database } from './database.types';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = Boolean(url && key);

// Si faltan las variables, la app muestra una pantalla de configuración en vez de romperse
export const supabase = createClient<Database>(url ?? 'http://localhost', key ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export const MEMORIES_BUCKET = 'memories';
export const AVATARS_BUCKET = 'avatars';
export const WISHES_BUCKET = 'wishes';
