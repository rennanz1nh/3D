// Prophecy Studio — Chaveiro com nome (2 cores no AMS)
// Exporte cada parte como STL separado e junte no Bambu Studio como partes do mesmo objeto:
//   openscad -D 'nome="Ana"' -D 'parte="base"'  -o base.stl  chaveiro-nome.scad
//   openscad -D 'nome="Ana"' -D 'parte="texto"' -o texto.stl chaveiro-nome.scad
// Ou rode:  npm run chaveiro -- "Ana"

nome = "Prophecy";
fonte = "Liberation Sans:style=Bold";
tamanho_texto = 9;      // altura das letras (mm)
espessura_base = 3;     // mm
relevo_texto = 1.2;     // quanto o texto sobe (mm) — múltiplo de 0.2 fica perfeito
margem = 3.5;           // borda em volta do texto (mm)
furo = 4.5;             // diâmetro do furo da argola (mm)
parte = "tudo";         // "base", "texto" ou "tudo"

$fn = 64;

module letras() {
  text(nome, size = tamanho_texto, font = fonte, halign = "left", valign = "center");
}

// Retângulo exato em volta do texto (truque do bounding box 2D), então serve para qualquer nome.
module caixa_texto() {
  intersection() {
    hull() for (d = [-500, 500]) translate([0, d]) children();
    hull() for (d = [-500, 500]) translate([d, 0]) children();
  }
}

aba = furo / 2 + 2.6; // raio da aba da argola
module contorno() {
  hull() {
    offset(r = margem) offset(delta = -0.01) caixa_texto() letras();
    translate([-aba + 0.6, 0]) circle(r = aba);
  }
}

module base() {
  difference() {
    linear_extrude(espessura_base) contorno();
    translate([-aba + 0.6, 0, -1]) cylinder(d = furo, h = espessura_base + 2);
  }
}

module texto() {
  translate([0, 0, espessura_base]) linear_extrude(relevo_texto) letras();
}

if (parte == "base" || parte == "tudo") color("#1A1A1A") base();
if (parte == "texto" || parte == "tudo") color("#F4F4F0") texto();
