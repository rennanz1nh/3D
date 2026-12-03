/* Can we sell prints of this model? Reads the licence text shown on MakerWorld / Printables /
   Thingiverse and says whether commercial use looks allowed. Not legal advice: the UI always
   asks the owner to confirm on the model page. */

export type NivelLicenca = "comercial" | "credito" | "proibida" | "desconhecida";

export type AvaliacaoLicenca = {
  nivel: NivelLicenca;
  titulo: string;
  detalhe: string;
  /** The listing must credit the designer. */
  exigeCredito: boolean;
};

export function avaliarLicenca(texto: string | null | undefined): AvaliacaoLicenca {
  const t = (texto ?? "").trim();
  if (!t) {
    return {
      nivel: "desconhecida",
      titulo: "Licença não informada",
      detalhe: "Confira a licença na página do modelo antes de vender impressões.",
      exigeCredito: false,
    };
  }
  const s = t.toLowerCase().replace(/[‐-―]/g, "-");

  // Non-commercial first: "BY-NC" contains "BY", and "non-commercial" contains "commercial".
  if (/\bnc\b|-nc\b|\bnc-|non-?\s?commercial|noncommercial|não comercial|nao comercial|no commercial|not for commercial|personal use only|for personal use/.test(s)) {
    return {
      nivel: "proibida",
      titulo: "Licença não comercial",
      detalhe: "Esta licença (NC / uso pessoal) proíbe vender impressões. Peça uma licença comercial ao autor ou escolha outro modelo.",
      exigeCredito: true,
    };
  }
  if (/standard digital file licen[sc]e|standard licen[sc]e|all rights reserved|todos os direitos/.test(s)) {
    return {
      nivel: "proibida",
      titulo: "Licença padrão (sem uso comercial)",
      detalhe: "A Standard Digital File License do MakerWorld/Printables só permite uso pessoal. Para vender, compre a licença comercial do autor (se ele oferecer).",
      exigeCredito: false,
    };
  }
  if (/\bcc0\b|public domain|domínio público|dominio publico/.test(s)) {
    return { nivel: "comercial", titulo: "Domínio público (CC0)", detalhe: "Pode vender impressões. Dar crédito é opcional, mas é boa prática.", exigeCredito: false };
  }
  if (/commercial licen[sc]e|commercial use (is )?(allowed|permitted|ok)|licen[cs]a comercial|sell (the )?prints|can be sold|merchant|bambu lab commercial/.test(s)) {
    return { nivel: "comercial", titulo: "Licença comercial", detalhe: "O autor permite vender impressões. Confira se há limite de unidades ou exigência de crédito.", exigeCredito: false };
  }
  if (/\bcc[\s-]?by\b|creative commons|attribution|\bby-sa\b|\bby-nd\b|\bcc[\s-]?by[\s-]?(sa|nd)/.test(s)) {
    const nd = /\bnd\b|-nd\b|no ?deriv/.test(s);
    return {
      nivel: "credito",
      titulo: nd ? "Creative Commons BY-ND" : "Creative Commons BY",
      detalhe: nd
        ? "Pode vender, dando crédito ao autor, mas sem modificar o modelo (escala ou recorte podem contar como modificação)."
        : "Pode vender impressões dando crédito ao autor no anúncio.",
      exigeCredito: true,
    };
  }
  if (/\b(gpl|lgpl|mit|bsd|apache)\b/.test(s)) {
    return { nivel: "credito", titulo: "Licença aberta", detalhe: "Licença de software aberta: em geral permite vender, mantendo o crédito e o aviso de licença.", exigeCredito: true };
  }
  return {
    nivel: "desconhecida",
    titulo: "Licença não reconhecida",
    detalhe: "Não reconhecemos esta licença. Leia os termos na página do modelo antes de vender.",
    exigeCredito: false,
  };
}

/** Credit line for listings: "Design by Jane (MakerWorld), CC BY 4.0." */
export function linhaCredito(autor: string, site: string, licenca: string) {
  const a = autor.trim();
  if (!a) return "";
  return `Design by ${a}${site ? ` (${site})` : ""}${licenca.trim() ? `, ${licenca.trim()}` : ""}.`;
}
