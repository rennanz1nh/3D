import type { AnaliseMalha } from "./analise-malha";
import { gramasSuporte, paredesFinas as temParedesFinas, REGRAS, type Posicao, type RegrasMalha } from "./regras-impressao";

/* Step-by-step tips to set up the P2S for one product, from the mesh analysis plus the
   product's profile and AMS slots. */

export type ContextoDicas = {
  perfil: { nome: string; alturaCamada: number; paredes: number; preenchimentoPct: number; padraoPreenchimento: string; placa: string; suportes: string; brim: string };
  orientacao?: string;
  materiais: string[];
  slots: { slot: number; nome: string; parte: string; preset?: string; temperaturaBico?: number; hex?: string; gramas?: number }[];
  /** Per part: name and its Z range, to know when each colour starts. */
  partes: { nome: string; zMin: number; zMax: number }[];
  /** Walls, bridges, knife edges and support (regras-impressao, from text-to-cad). */
  regras?: RegrasMalha;
  /** Set when another way of lying on the plate is better than the current one. */
  melhorPosicao?: Posicao;
};

export type Dica = { titulo: string; texto: string; destaque?: boolean };

const mm = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");

export function gerarDicas(a: AnaliseMalha, c: ContextoDicas): { antes: Dica[]; fatiar: Dica[]; depois: Dica[] } {
  const [sx, sy, sz] = a.tamanho;
  const contatoPct = a.contatoMesaMm2 / Math.max(1, sx * sy);
  const balancoPct = a.balancoMm2 / Math.max(1, a.areaMm2);
  const alta = sz / Math.max(1, Math.min(sx, sy)) > 2.5;
  const multicor = c.slots.length > 1;
  const soPLA = c.materiais.every((m) => m.startsWith("PLA"));
  const reparar = a.bordasAbertas > 0 || a.arestasNaoManifold > 0 || a.normaisInvertidas;
  const zBase = a.min[2];
  const partesAcima = c.partes.filter((p) => p.zMin > zBase + 0.1);
  const relevoFino = partesAcima.some((p) => p.zMax - p.zMin <= 1.6);
  const r = c.regras;
  const paredesFinas = !!r && temParedesFinas(r);
  const supG = r ? gramasSuporte(r.suporteCm3) : null;

  const antes: Dica[] = [
    { titulo: "Placa limpa", texto: `Use a ${c.perfil.placa}. Lave com água e detergente e não encoste os dedos onde a peça vai ficar: gordura da mão é a causa nº 1 de peça soltando.` },
    multicor
      ? {
          titulo: "Carregue o AMS",
          texto:
            c.slots.map((s) => `slot ${s.slot}: ${s.nome} (${s.parte})`).join(" · ") +
            `. No Bambu Studio, configure cada slot com o preset ${[...new Set(c.slots.map((s) => s.preset ?? "do filamento"))].join(" / ")}.`,
          destaque: true,
        }
      : { titulo: "Filamento", texto: `${c.slots[0]?.nome ?? "Filamento"} no AMS ou no carretel externo, com o tipo certo selecionado no Bambu Studio.` },
    ...(c.slots.some((s) => s.preset?.startsWith("Generic"))
      ? [
          {
            titulo: "Calibre o filamento uma vez",
            texto: `Filamento de outra marca: na P2S rode Calibração → Dinâmica de fluxo para cada rolo e salve no slot do AMS. Bico em ${c.slots.find((s) => s.temperaturaBico)?.temperaturaBico ?? 215} °C.`,
          },
        ]
      : []),
    ...(soPLA
      ? [
          {
            titulo: "PLA na P2S fechada",
            texto:
              "A P2S não aquece a câmara: ela troca o ar sozinha (circulação interna/externa) e liga o ventilador com PLA, então pode imprimir com a porta fechada. Se aparecer entupimento ou a peça amolecer, abra a porta ou a tampa de cima.",
          },
        ]
      : []),
  ];

  const fatiar: Dica[] = [
    ...(reparar ? [{ titulo: "Conserte o modelo antes", texto: "O arquivo tem problemas de malha. No Bambu Studio: botão direito na peça → Consertar modelo. Depois fatie de novo.", destaque: true }] : []),
    { titulo: `Perfil ${c.perfil.nome}`, texto: `Camada ${c.perfil.alturaCamada} mm, ${c.perfil.paredes} paredes, ${c.perfil.preenchimentoPct}% ${c.perfil.padraoPreenchimento}.` },
    multicor
      ? { titulo: "Importe as partes juntas", texto: "Arraste todos os .stl de uma vez e responda “Sim” quando o Bambu Studio perguntar se é um objeto com várias partes. Depois pinte cada parte com o slot dela." }
      : { titulo: "Importar", texto: "Arraste o arquivo para o Bambu Studio e use “Deitar na face” (tecla F) se a peça não vier apoiada." },
    c.melhorPosicao
      ? {
          titulo: "Mude a posição",
          texto: `${c.melhorPosicao.nome} gasta menos suporte (${c.melhorPosicao.suporteG < 0.5 ? "nenhum" : `≈ ${mm(c.melhorPosicao.suporteG)} g`}). Em “Editar para imprimir”, clique em Melhor posição e baixe o 3MF já girado.`,
          destaque: true,
        }
      : { titulo: "Orientação", texto: c.orientacao ? `${c.orientacao}.` : "Deite a peça na maior face plana; é a que dá mais aderência e menos suporte." },
    ...(contatoPct < 0.3 || alta
      ? [{ titulo: "Ative o brim", texto: alta ? "A peça é alta e estreita: brim externo de 5 mm evita que ela solte ou tombe no meio da impressão." : `Pouca área encosta na mesa (${mm(a.contatoMesaMm2)} mm²): brim externo de 5 mm segura a peça.`, destaque: true }]
      : [{ titulo: "Sem brim", texto: "A base é grande e plana: brim no automático já basta." }]),
    ...(balancoPct >= 0.02
      ? [
          {
            titulo: "Suporte em árvore",
            texto: `${Math.round(balancoPct * 100)}% da peça fica no ar${supG !== null && supG >= 0.5 ? ` (≈ ${mm(supG)} g de suporte, estimativa alta)` : ""}. Ative Suporte → Árvore (automático), ângulo limite 30°.`,
            destaque: true,
          },
        ]
      : [{ titulo: "Sem suporte", texto: "Nada fica pendurado acima de 45°: deixe o suporte desligado." }]),
    ...(multicor
      ? [
          {
            titulo: "Troca de cor",
            texto:
              partesAcima.length > 0
                ? `As cores de cima começam em ${partesAcima.map((p) => `${mm(p.zMin)} mm (${p.nome})`).join(", ")}. Até lá é uma cor só, então há poucas trocas e pouca purga. Deixe a torre de purga ligada e marque “Purgar no preenchimento”.`
                : "As cores se misturam nas mesmas camadas: deixe a torre de purga ligada e marque “Purgar no preenchimento” para gastar menos.",
          },
        ]
      : []),
    ...(r && r.pontes.longas > 0
      ? [{ titulo: "Teto no ar", texto: `Um teto plano atravessa ${mm(r.pontes.maiorVaoMm)} mm sem apoio; a ponte só segura até ${REGRAS.ponteMaxMm} mm. Ative suporte só para essa parte (pintar suporte) ou gire a peça.`, destaque: true }]
      : r && r.pontes.quantidade > 0
        ? [{ titulo: "Pontes", texto: `Os tetos de até ${mm(r.pontes.maiorVaoMm)} mm saem em ponte, sem suporte. Deixe a ventilação de ponte em 100% (padrão do PLA).` }]
        : []),
    ...(paredesFinas
      ? [{ titulo: "Paredes finas", texto: `Partes com menos de ${REGRAS.paredeMinMm} mm (duas linhas do bico ${REGRAS.bicoMm}). Em Qualidade, deixe o gerador de paredes em Arachne para elas saírem; se sumirem na pré-visualização, engrosse no arquivo de origem.`, destaque: true }]
      : []),
    ...(r && r.paredes.deitadas.finas > 0
      ? [{ titulo: "Piso fino", texto: `Há um piso ou topo com menos de ${REGRAS.camadasMinPiso} camadas de ${REGRAS.camadaMm} mm. Use camada 0.12 mm ou engrosse para pelo menos 0,4 mm.` }]
      : []),
    ...(r && r.facas.comprimentoMm > 1 ? [{ titulo: "Quinas finas", texto: "Quinas com menos de 45° de material saem arredondadas. Se a ponta importa, chanfre ou abra o ângulo no arquivo." }] : []),
    ...(relevoFino ? [{ titulo: "Acabamento do relevo", texto: "O relevo de cima é fino. Ative Passar a ferro (Ironing) só nas superfícies do topo para ficar liso; se as letras tiverem traço fino, use camada 0.12 mm." }] : []),
    { titulo: "Antes de enviar", texto: "Escolha a impressora “Bambu Lab P2S 0.4 nozzle” no Bambu Studio, confira a pré-visualização camada por camada e deixe marcados “Nivelamento da mesa” e “Calibração de fluxo” na primeira vez com cada filamento." },
    {
      titulo: "Confira antes de apertar Imprimir",
      texto: `Impressora P2S · placa ${c.perfil.placa} · bico 0.4 aço endurecido · ${multicor ? `mapa do AMS (${c.slots.map((s) => `A${s.slot} ${s.nome}`).join(", ")})` : "filamento certo no slot"} · mesa limpa e vazia · alguém por perto na primeira camada.`,
      destaque: true,
    },
  ];

  const depois: Dica[] = [
    { titulo: "Primeira camada", texto: "Acompanhe os 2–3 primeiros minutos pela câmera ou ao vivo: se a linha não grudar, cancele, limpe a placa e tente de novo." },
    { titulo: "Tirar da mesa", texto: "Espere a placa esfriar uns minutos, tire a placa e flexione: a peça solta sozinha, sem espátula." },
    { titulo: "Registre", texto: "Anote tempo e gramas reais no histórico do produto. Na próxima, é só repetir." },
  ];

  return { antes, fatiar, depois };
}
