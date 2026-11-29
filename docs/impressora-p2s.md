# Bambu Lab P2S Combo — ficha técnica e como usamos

Levantamento feito em 11/29/2026 a partir das fontes no fim da página. Onde as fontes divergem, vale o número oficial da Bambu.

## Especificações

| Item | P2S |
|---|---|
| Volume de impressão | **256 × 256 × 256 mm** (usado na análise 3D: “Cabe na mesa”) |
| Movimento | CoreXY, fechada |
| Velocidade máx. | 600 mm/s · aceleração 20.000 mm/s² |
| Bico | **0,4 mm de aço endurecido**, troca rápida com uma trava (existem 0,2 / 0,6 / 0,8) |
| Temperatura do bico | até **300 °C** |
| Mesa | até **110 °C** (alguns sites dizem 120 °C; o FAQ da Bambu diz 110 °C) |
| Placa que vem na caixa | **Textured PEI** |
| Câmara | **não é aquecida**: a P2S controla a temperatura trocando o ar (circulação interna/externa) |
| Tela / câmera | tela touch de 5" · câmera 1080p 30 fps |
| AMS do Combo | **AMS 2 Pro** (4 slots) |
| Potência | 1000 W nominal em 110 V; ~200 W em média imprimindo PLA (usamos 200 W na calculadora) |
| Preço (Combo, EUA) | $649 na loja da Bambu em 11/2026 (já foi $749–$799); usamos $649 até saber o valor pago |

## O que isso muda no nosso dia a dia

- **Filamentos:** o bico de aço endurecido aguenta filamentos abrasivos (PLA-CF, PETG-CF, glow). Bico 300 °C e mesa 110 °C cobrem PLA, PETG, TPU, ABS e ASA.
- **PLA com a porta fechada:** como a câmara não é aquecida e a P2S troca o ar sozinha, PLA pode ser impresso fechado. Se aparecer entupimento (heat creep) ou peça amolecendo, abra a porta ou a tampa de cima.
- **Filamento de outra marca (ex.: Insignia):** use o preset Generic PLA e rode a calibração de dinâmica de fluxo uma vez por rolo; o valor fica salvo no slot do AMS.
- **Bambu Studio:** escolha a impressora “Bambu Lab P2S 0.4 nozzle” e os presets de processo da P2S (0.20mm Standard, 0.12mm Fine…).
- **Primeira configuração:** siga o guia de unboxing da Bambu e rode a calibração completa (nivelamento da mesa, compensação de vibração e fluxo).

## Fontes

- [P2S FAQ — Bambu Lab Wiki](https://wiki.bambulab.com/en/p2s/manual/p2s-faq)
- [Bambu Lab P2S specs — Nozzle Notes](https://nozzlenotes.com/articles/printers/bambu-lab-p2s-first-look)
- [Bambu Lab P2S — SimplyPrint](https://simplyprint.io/compatibility/bambu-lab-p2s)
- [Bambu Lab P2S — Micro Center](https://www.microcenter.com/product/705069/bambu-lab-p2s-3d-printer)
- [P2S disponível nos EUA — Tom's Hardware](https://www.tomshardware.com/3d-printing/the-bambu-lab-p2s-is-now-available-to-buy-in-the-u-s-logistics-delays-appear-to-have-been-resolved)
- [P2S Buying Guide — makers101](https://makers101.com/bambu-lab-p2s/)
- [Heat creep — Bambu Lab Wiki](https://wiki.bambulab.com/en/filament-acc/filament/heat-creep)
