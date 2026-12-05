import {
  LayoutDashboard, Package, ShoppingBag, Users, Megaphone, Sparkles, Plug, Camera, Store, Settings,
  Boxes, Spool, SlidersHorizontal, Calculator, Printer, type LucideIcon,
} from "lucide-react";

export type NavItem = { title: string; url: string; icon: LucideIcon; exact?: boolean; extraPaths?: string[]; filhos?: NavItem[] };
/** `id` identifies the group when we remember which ones the user left collapsed. */
export type NavSection = { id: string; title: string; items: NavItem[] };

// Same groups as the Cosmetic Marketplace Admin V2, for a 3D store. Channel pages live under /admin/canais.
// Settings and the online store sit in the top bar instead of here.
export const SECTIONS: NavSection[] = [
  {
    id: "principal",
    title: "Menu principal",
    items: [
      { title: "Dashboard", url: "/admin", icon: LayoutDashboard, exact: true },
      { title: "Produtos", url: "/admin/produtos", icon: Package },
      { title: "Pedidos", url: "/admin/pedidos", icon: ShoppingBag },
      { title: "Clientes", url: "/admin/clientes", icon: Users },
      { title: "Campanhas", url: "/admin/campanhas", icon: Megaphone },
    ],
  },
  {
    id: "canais",
    title: "Canais de venda",
    items: [{ title: "Canais e conexões", url: "/admin/canais", icon: Plug }],
  },
  {
    id: "estudio",
    title: "Estúdio 3D",
    items: [
      { title: "Create", url: "/admin/create", icon: Sparkles },
      { title: "Estúdio", url: "/admin/estudio", icon: Printer },
      { title: "Modelos 3D", url: "/admin/modelos", icon: Boxes },
      { title: "Filamentos", url: "/admin/filamentos", icon: Spool },
      // Perfis é uma aba dentro da calculadora: as duas páginas compartilham a mesma barra de abas.
      {
        title: "Calculadora",
        url: "/admin/calculadora",
        icon: Calculator,
        filhos: [{ title: "Perfis", url: "/admin/perfis", icon: SlidersHorizontal }],
      },
    ],
  },
  {
    id: "marketing",
    title: "Marketing",
    items: [{ title: "Social Media", url: "/admin/social", icon: Camera }],
  },
];

/** Links that live on the right of the top bar, not in the side menu. */
export const TOPO: NavItem[] = [
  { title: "Loja online", url: "/admin/loja", icon: Store },
  { title: "Configurações", url: "/admin/configuracoes", icon: Settings },
];

export const TABS: NavItem[] = [
  { title: "Início", url: "/admin", icon: LayoutDashboard, exact: true },
  { title: "Pedidos", url: "/admin/pedidos", icon: ShoppingBag },
  { title: "Produtos", url: "/admin/produtos", icon: Package },
];

export const itemActive = (pathname: string, item: NavItem) =>
  item.exact
    ? pathname === item.url
    : [item.url, ...(item.extraPaths ?? [])].some((u) => pathname === u || pathname.startsWith(u + "/"));

/** True when the item itself or one of its sub-items is the open page. */
export const ramoActive = (pathname: string, item: NavItem): boolean =>
  itemActive(pathname, item) || (item.filhos ?? []).some((f) => ramoActive(pathname, f));
