/* Prophecy Studio store/admin data: shared Supabase project (CRM - Cosmetic MKT), schema "prophecy_3d"
   (exposed to the Data API). Row Level Security decides who sees what:
   - anon (the storefront): published products, banners, site settings, approved reviews;
     may insert reviews, newsletter sign-ups and contact messages.
   - authenticated + listed in prophecy_3d.admins: everything except channel tokens.
   - service_role (server only, SUPABASE_SERVICE_ROLE_KEY): crons, webhooks, OAuth callbacks. */
import { CHAVE_PUBLICA, URL_SUPABASE } from "@/lib/arquivos";

export const SCHEMA = "prophecy_3d" as const;
export const SUPABASE_URL = URL_SUPABASE;
export const SUPABASE_CHAVE = CHAVE_PUBLICA;
export const OPCOES_DB = { db: { schema: SCHEMA } } as const;
