import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const DEMO = import.meta.env.VITE_DEMO === '1'
export const sb = !DEMO && url && key ? createClient(url, key) : null
