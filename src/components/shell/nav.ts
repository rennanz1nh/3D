import { LayoutDashboard, Package, Spool, SlidersHorizontal, Calculator, type LucideIcon } from "lucide-react";

export type NavItem = { title: string; url: string; icon: LucideIcon; exact?: boolean };
export type NavSection = { title: string; items: NavItem[] };

// One menu, no section headers.
export const SECTIONS: NavSection[] = [
  {
    title: "",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard, exact: true },
      { title: "Produtos", url: "/produtos", icon: Package },
      { title: "Filamentos", url: "/filamentos", icon: Spool },
      { title: "Perfis", url: "/perfis", icon: SlidersHorizontal },
      { title: "Calculadora", url: "/calculadora", icon: Calculator },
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
