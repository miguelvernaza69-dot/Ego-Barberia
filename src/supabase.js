// En el siguiente paso conectaremos este archivo con tu proyecto Supabase.
// Nunca pongas aquí la service_role key. Solo se usa la clave anon/public.
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && anonKey ? createClient(url, anonKey) : null;