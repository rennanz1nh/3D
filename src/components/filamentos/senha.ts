"use client";

/** The studio password, remembered per browser so the forms and the stock view share it. */
export const CHAVE_SENHA = "prophecy-senha-estudio";

export function lerSenha(): string {
  try {
    return window.localStorage.getItem(CHAVE_SENHA) ?? "";
  } catch {
    return "";
  }
}

export function guardarSenha(senha: string) {
  try {
    window.localStorage.setItem(CHAVE_SENHA, senha.trim());
  } catch {
    // Storage blocked: the password just won't be remembered.
  }
}
