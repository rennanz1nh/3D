import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { OPCOES_DB, SUPABASE_CHAVE, SUPABASE_URL } from "@/lib/db/config";

/* Keeps the Supabase session cookie fresh and sends visitors without a session from /admin to /login.
   The admin check itself (prophecy_3d.admins) happens in app/admin/layout.tsx. */
export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });
  const db = createServerClient(SUPABASE_URL, SUPABASE_CHAVE, {
    ...OPCOES_DB,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of lista) resposta.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await db.auth.getUser();
  if (!data.user && request.nextUrl.pathname.startsWith("/admin")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  return resposta;
}

export const config = { matcher: ["/admin/:path*", "/login"] };
