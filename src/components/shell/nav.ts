import { LayoutDashboard, Package, Spool, SlidersHorizontal, Calculator, Store, ClipboardList, type LucideIcon } from "lucide-react";

export type NavItem = { title: string; url: string; icon: LucideIcon; exact?: boolean };
export type NavSection = { title: string; items: NavItem[] };

export const SECTIONS: NavSection[] = [
  {
    title: "Estúdio",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard, exact: true },
      { title: "Produtos", url: "/produtos", icon: Package },
      { title: "Impressões", url: "/impressoes", icon: ClipboardList },
    ],
  },
  {
    title: "Impressão",
    items: [
      { title: "Filamentos", url: "/filamentos", icon: Spool },
      { title: "Perfis", url: "/perfis", icon: SlidersHorizontal },
    ],
  },
  {
    title: "Vendas",
    items: [
      { title: "Calculadora", url: "/calculadora", icon: Calculator },
      { title: "Canais e taxas", url: "/canais", icon: Store },
    ],
  },
];

export const TABS: NavItem[] = [
  { title: "Início", url: "/", icon: LayoutDashboard, exact: true },
  { title: "Produtos", url: "/produtos", icon: Package },
  { title: "Calculadora", url: "/calculadora", icon: Calculator },
];

export const itemActive = (pathname: string, item: NavItem) =>
  item.exact ? pathname === item.url : pathname === item.url || pathname.startsWith(item.url + "/");
