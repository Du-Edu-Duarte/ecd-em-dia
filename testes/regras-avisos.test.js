// Testes do aviso diário no celular. Para rodar: node --test testes/*.test.js
const { test } = require("node:test");
const assert = require("node:assert");
const Mens = (global.RegrasMensalidades = require("../js/regras/mensalidades.js"));
const Cob = require("../js/regras/cobrancas.js");
const A = require("../js/regras/avisos.js");

const hoje = "2026-12-10";
const aluno = (id, nome, dia, extra = {}) => ({ id, nome, status: "ativo", valor: 150, diaVencimento: dia, inicio: "2026-12-01", cadastradoEm: "2026-12-01", ...extra });

test("monta o aviso com atrasados primeiro e quem vence hoje, amanhã e em 5 dias", () => {
  const alunos = [aluno("c", "Carla Souza", 8), aluno("e", "Eduardo Lima", 10), aluno("b", "Bruno", 11), aluno("f", "Fabi", 15), aluno("z", "Zeca", 20)];
  const ms = A.completar([], alunos, hoje, Mens);
  const aviso = A.montar(Cob.deHoje(ms, alunos, [], hoje), hoje, Mens);
  assert.equal(aviso.titulo, "4 cobranças para hoje");
  assert.equal(aviso.corpo, "Carla venceu há 2 dias · Eduardo vence hoje · Bruno vence amanhã · Fabi vence em 5 dias. Toque para cobrar.");
});

test("sem nada para cobrar, não manda aviso; já pago não entra", () => {
  const alunos = [aluno("e", "Eduardo", 10)];
  const paga = [{ id: "e_2026-12", alunoId: "e", competencia: "2026-12", vencimento: "2026-12-10", valor: 150, valorPago: 150 }];
  assert.equal(A.montar(Cob.deHoje(A.completar(paga, alunos, hoje, Mens), alunos, [], hoje), hoje, Mens), null);
});

test("muitos alunos: mostra 4 nomes e 'e mais N'; ontem no singular", () => {
  const alunos = ["Ana", "Bia", "Cris", "Duda", "Edu", "Fe"].map((n, i) => aluno(String(i), n, 9));
  const aviso = A.montar(Cob.deHoje(A.completar([], alunos, hoje, Mens), alunos, [], hoje), hoje, Mens);
  assert.equal(aviso.titulo, "6 cobranças para hoje");
  assert.ok(aviso.corpo.startsWith("Ana venceu ontem"));
  assert.ok(aviso.corpo.includes("e mais 2."));
});
