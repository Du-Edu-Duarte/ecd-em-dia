// Testes dos planos (2x a 5x por semana; mensal, trimestral, semestral, anual). Para rodar: node --test testes/*.test.js
const { test } = require("node:test");
const assert = require("node:assert");
const M = require("../js/regras/mensalidades.js");
const P = require("../js/regras/planos.js");

const aluno = (extra) => ({ status: "ativo", diaVencimento: 10, valor: 420, inicio: "2026-03-05", ...extra });
const comps = (a, hoje, cad) => M.paraGerar(a, hoje, cad).map((x) => x.competencia);

test("mensal continua igual: uma cobrança por mês", () => {
  assert.deepEqual(comps(aluno({}), "2026-06-01", "2026-03-01"), ["2026-03", "2026-04", "2026-05", "2026-06"]); // o mês atual sempre entra
});

test("trimestral cobra a cada 3 meses a partir da primeira", () => {
  assert.deepEqual(comps(aluno({ periodo: "trimestral" }), "2026-12-20", "2026-03-01"), ["2026-03", "2026-06", "2026-09", "2026-12"]);
});

test("anual de quem já pagou antes do cadastro só cobra no aniversário do plano", () => {
  assert.deepEqual(comps(aluno({ periodo: "anual" }), "2026-11-27", "2026-11-20"), []);
  assert.deepEqual(comps(aluno({ periodo: "anual" }), "2027-03-06", "2026-11-20"), ["2027-03"]); // D-4: já aparece
});

test("início depois do vencimento do mês: a primeira cobrança é a do mês de início", () => {
  assert.deepEqual(comps(aluno({ periodo: "semestral", inicio: "2026-03-15" }), "2026-10-12", "2026-03-15"), ["2026-03", "2026-09"]);
});

test("nome, valor por mês, validação e aviso de frequência", () => {
  const p = { vezes: 3, periodo: "trimestral", valor: 420 };
  assert.equal(P.nome(p), "3x por semana · Trimestral");
  assert.equal(P.porMes(p), 140);
  assert.equal(P.validar({ ...p, valor: 0 }), "Informe o valor do plano 3x por semana · Trimestral.");
  assert.equal(P.repetido([p, { ...p, valor: 400 }]), "3x por semana · Trimestral");
  assert.equal(P.avisoFrequencia(p, 5), "As turmas somam 5 dias por semana, mas o plano é de 3x.");
  assert.equal(P.avisoFrequencia(p, 3), "");
  assert.deepEqual(P.ordenar([{ vezes: 5, periodo: "anual" }, { vezes: 2, periodo: "mensal" }, { vezes: 4, periodo: "mensal" }])
    .map((x) => P.nome(x)), ["2x por semana · Mensal", "4x por semana · Mensal", "5x por semana · Anual"]);
});

test("trimestral pago antes do cadastro: não cobra até acabar o período pago", () => {
  const a = aluno({ periodo: "trimestral", inicio: "2026-12-09", ultimoPagamento: "2026-11-15" });
  assert.deepEqual(comps({ ...a, ultimoPagamento: "" }, "2026-12-24", "2026-12-09"), ["2026-12"]); // o caso relatado
  assert.deepEqual(comps(a, "2026-12-24", "2026-12-09"), []);
  assert.deepEqual(comps(a, "2027-02-04", "2026-12-09"), ["2027-02"]);
  assert.deepEqual(comps(a, "2027-05-20", "2026-12-09"), ["2027-02", "2027-05"]);
  assert.equal(M.proximaCobranca(a, "2026-12-24"), "2027-02-10");
  assert.equal(M.proximaCobranca({ ...a, periodo: "semestral" }, "2026-12-24"), "2027-05-10");
  assert.equal(M.proximaCobranca({ ...a, ultimoPagamento: "2026-09-02" }, "2026-12-24"), "2026-12-10"); // período acabou: cobra
  assert.equal(M.proximaCobranca({ ...a, periodo: "anual", ultimoPagamento: "2025-12-31", diaVencimento: 31 }, "2026-12-24"), "2026-12-31");
});

test("mensalidade dentro do período pago é reconhecida; plano mensal ignora o campo", () => {
  const a = aluno({ periodo: "trimestral", ultimoPagamento: "2026-11-15" });
  assert.deepEqual(["2026-10", "2026-11", "2026-12", "2027-01", "2027-02"].map((c) => M.jaCoberta(a, c)), [false, true, true, true, false]);
  assert.equal(M.jaCoberta({ ...a, periodo: "mensal" }, "2026-12"), false);
  assert.deepEqual(comps({ ...a, periodo: "mensal", inicio: "2026-12-01" }, "2026-12-24", "2026-12-01"), ["2026-12"]);
});
