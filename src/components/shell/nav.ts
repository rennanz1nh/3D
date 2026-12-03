import {
  LayoutDashboard, Package, ShoppingBag, Users, Megaphone, Sparkles, Plug, Camera, Store, Settings,
  Boxes, Spool, SlidersHorizontal, Calculator, Printer, type LucideIcon,
} from "lucide-react";

export type NavItem = { title: string; url: string; icon: LucideIcon; exact?: boolean; extraPaths?: string[] };
export type NavSection = { title: string; items: NavItem[] };

// Same groups as the Cosmetic Marketplace Admin V2, for a 3D store. Channel pages live under /admin/canais.
export const SECTIONS: NavSection[] = [
  {
    title: "Menu principal",
    items: [
      { title: "Dashboard", url: "/admin", icon: LayoutDashboard, exact: true },
      { title: "Produtos", url: "/admin/produtos", icon: Package },
      { title: "Pedidos", url: "/admin/pedidos", icon: ShoppingBag },
      { title: "Clientes", url: "/admin/clientes", icon: Users },
      { title: "Campanhas", url: "/admin/campanhas", icon: Megaphone },
      { title: "Create", url: "/admin/create", icon: Sparkles },
    ],
  },
  {
    title: "Canais de venda",
    items: [
      { title: "Canais e conexões", url: "/admin/canais", icon: Plug },
      { title: "Loja online", url: "/admin/loja", icon: Store },
    ],
  },
  {
    title: "Marketing",
    items: [{ title: "Social Media", url: "/admin/social", icon: Camera }],
  },
  {
    title: "Estúdio 3D",
    items: [
      { title: "Estúdio", url: "/admin/estudio", icon: Printer },
      { title: "Modelos 3D", url: "/admin/modelos", icon: Boxes },
      { title: "Filamentos", url: "/admin/filamentos", icon: Spool },
      { title: "Perfis", url: "/admin/perfis", icon: SlidersHorizontal },
      { title: "Calculadora", url: "/admin/calculadora", icon: Calculator },
    ],
  },
  {
    title: "",
    items: [{ title: "Configurações", url: "/admin/configuracoes", icon: Settings }],
  },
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
