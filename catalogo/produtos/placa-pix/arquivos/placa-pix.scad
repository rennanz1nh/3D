// Prophecy Studio — Placa "Pague com Pix" (2 cores no AMS)
// Não edite o QR à mão: gere tudo com
//   npm run placa-pix -- --chave "sua@chave.com" --nome "Nome Recebedor" --cidade "Cidade" --loja "Nome da Loja"
// O script escreve qr-dados.scad (QR + textos) e exporta base.stl e detalhes.stl.
// No Bambu Studio: importe os dois STLs juntos, responda "Sim" para tratar como UM objeto
// com várias partes, e pinte: base = branco, detalhes = preto.

include <qr-dados.scad>

largura = 100;          // mm
altura = 140;           // mm
espessura_base = 2.4;   // 12 camadas de 0.2
relevo = 0.8;           // 4 camadas de 0.2 — detalhes em outra cor
qr_tamanho = 72;        // lado do QR (mm), já sem a zona branca
borda = 2.2;            // moldura (mm)
raio = 6;               // canto arredondado
fonte = "Liberation Sans:style=Bold";
parte = "tudo";         // "base", "detalhes" ou "tudo"

$fn = 48;

n = len(qr);
modulo = qr_tamanho / n;
qr_y = 38;              // canto de baixo do QR

module retangulo(l, a, r) {
  translate([r, r]) offset(r = r) square([l - 2 * r, a - 2 * r]);
}

module base() {
  linear_extrude(espessura_base) retangulo(largura, altura, raio);
}

module moldura() {
  difference() {
    retangulo(largura, altura, raio);
    translate([borda, borda]) retangulo(largura - 2 * borda, altura - 2 * borda, raio - borda);
  }
}

module codigo() {
  translate([(largura - qr_tamanho) / 2, qr_y])
    for (y = [0 : n - 1], x = [0 : n - 1])
      if (qr[y][x] == 1)
        // linha 0 do QR fica em cima
        translate([x * modulo, (n - 1 - y) * modulo]) square([modulo + 0.01, modulo + 0.01]);
}

module textos() {
  translate([largura / 2, altura - 15]) text(titulo, size = tam_titulo, font = fonte, halign = "center", valign = "center");
  translate([largura / 2, 25]) text(loja, size = tam_loja, font = fonte, halign = "center", valign = "center");
  translate([largura / 2, 13]) text(chave_texto, size = tam_chave, font = fonte, halign = "center", valign = "center");
}

module detalhes() {
  translate([0, 0, espessura_base]) linear_extrude(relevo) union() {
    moldura();
    codigo();
    textos();
  }
}

if (parte == "base" || parte == "tudo") color("#F4F4F0") base();
if (parte == "detalhes" || parte == "tudo") color("#1A1A1A") detalhes();
