import { createClient } from "@supabase/supabase-js";

// Exact fallback values so the deployed site works even without env vars.
const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://ckowqnkwnbimceymzvcn.supabase.co/rest/v1/";
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_bUhYbj578kTX-gm6n1drEg_6dAHEWgh";

// The Supabase JS client expects the project origin (it appends /rest/v1/ itself).
export const supabaseUrl = url.replace(/\/rest\/v1\/?$/, "");

export const supabase = createClient(supabaseUrl, anonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
