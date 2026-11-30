export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? "";
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";

/**
 * Master switch for accounts (sign up, sign in, cloud data). It is off: the public site is the demo only, with no
 * Log in or Create account buttons, and /login sends visitors to the landing page. The demo runs in the browser and
 * never needs Supabase. The account code (sign-up flow, api/, supabase/) is kept and tested; to bring accounts back,
 * set this to true and add the Supabase keys from .env.example.
 */
export const ACCOUNTS_LAUNCHED = false;

export const cloudEnabled = ACCOUNTS_LAUNCHED && Boolean(SUPABASE_URL && SUPABASE_KEY);

export const MODE_KEY = "sm-mode";
