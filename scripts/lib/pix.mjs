// "Pix Copia e Cola" (BR Code estático) — padrão EMV do Banco Central.
// Gera o texto que vai dentro do QR Code da placa Pix.

const campo = (id, valor) => `${id}${String(valor.length).padStart(2, "0")}${valor}`;

/** Remove acentos e caracteres fora do ASCII (o BR Code não aceita). */
export function limpar(txt) {
  return String(txt)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
    .trim();
}

/** CRC16/CCITT-FALSE (poly 0x1021, início 0xFFFF), em hexadecimal maiúsculo. */
export function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Normaliza a chave: CPF/CNPJ só números, telefone com +55, e-mail minúsculo, aleatória como veio. */
export function normalizarChave(chave) {
  const c = String(chave).trim();
  if (c.includes("@")) return c.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)) return c.toLowerCase();
  const digitos = c.replace(/\D/g, "");
  if (c.startsWith("+")) return `+${digitos}`;
  if (/^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$/.test(c) && (digitos.length === 10 || digitos.length === 11)) return `+55${digitos}`;
  return digitos || c; // CPF (11) ou CNPJ (14)
}

export function brCode({ chave, nome, cidade, valor, txid = "***", descricao }) {
  if (!chave) throw new Error("Informe a chave Pix");
  const nomeOk = limpar(nome || "").slice(0, 25);
  const cidadeOk = limpar(cidade || "").slice(0, 15);
  if (!nomeOk) throw new Error("Informe o nome do recebedor (até 25 letras)");
  if (!cidadeOk) throw new Error("Informe a cidade do recebedor (até 15 letras)");

  let conta = campo("00", "br.gov.bcb.pix") + campo("01", normalizarChave(chave));
  if (descricao) conta += campo("02", limpar(descricao).slice(0, 40));

  let p = campo("00", "01") + campo("26", conta) + campo("52", "0000") + campo("53", "986");
  if (valor && Number(valor) > 0) p += campo("54", Number(valor).toFixed(2));
  p += campo("58", "BR") + campo("59", nomeOk) + campo("60", cidadeOk) + campo("62", campo("05", limpar(txid).slice(0, 25) || "***"));
  p += "6304";
  return p + crc16(p);
}
