/*
 * regras/avisos.js
 * Monta o aviso diário que chega no celular do professor (notificação),
 * a partir das mesmas regras da tela "Cobranças de hoje". Só cálculo, sem tela.
 * Usada pelo robô diário (scripts/avisos-diarios.js) e testada em testes/regras-avisos.test.js.
 */
const RegrasAvisos = {
  MAX_NOMES: 4, // nomes no texto; o resto vira "e mais N"

  /*
   * As mensalidades que existem mais as que o sistema ainda criaria (quando o professor
   * não abre o app, as do mês novo ainda não foram gravadas). Não grava nada.
   */
  completar(mensalidades, alunos, hoje, Mens) {
    const ids = new Set(mensalidades.map((m) => m.id));
    const extras = [];
    alunos.forEach((a) => {
      Mens.paraGerar(a, hoje, a.cadastradoEm || null).forEach(({ competencia, vencimento }) => {
        const id = Mens.idMensalidade(a.id, competencia);
        if (!ids.has(id)) extras.push({ id, alunoId: a.id, competencia, vencimento, valor: a.valor, valorPago: 0, pagamentos: [] });
      });
    });
    return [...mensalidades, ...extras];
  },

  // Texto curto de cada aluno: "Carla venceu há 2 dias", "Eduardo vence hoje"
  frase(item, hoje, Mens) {
    const nome = String(item.aluno.nome || "").trim().split(/\s+/)[0];
    if (item.tipo === "hoje") return `${nome} vence hoje`;
    if (item.tipo === "d1") return `${nome} vence amanhã`;
    if (item.tipo === "d5") return `${nome} vence em 5 dias`;
    const dias = Mens.diasEntre(item.m.vencimento, hoje);
    return `${nome} venceu ${dias === 1 ? "ontem" : `há ${dias} dias`}`;
  },

  /*
   * grupos = RegrasCobrancas.deHoje(...). Devolve { titulo, corpo, total } ou null se não há
   * nada para cobrar hoje (aí não manda notificação nenhuma).
   */
  montar(grupos, hoje, Mens) {
    const itens = ["atraso", "hoje", "d1", "d5"].flatMap((g) => grupos[g] || []).filter((x) => !x.enviadoHoje);
    if (!itens.length) return null;
    const nomes = itens.slice(0, this.MAX_NOMES).map((x) => this.frase(x, hoje, Mens));
    const resto = itens.length - nomes.length;
    return {
      titulo: itens.length === 1 ? "1 cobrança para hoje" : `${itens.length} cobranças para hoje`,
      corpo: `${nomes.join(" · ")}${resto > 0 ? ` e mais ${resto}` : ""}. Toque para cobrar.`,
      total: itens.length,
    };
  },
};

if (typeof module !== "undefined") module.exports = RegrasAvisos;
