/*
 * scripts/avisos-diarios.js
 * Robô do aviso diário. Roda no GitHub Actions todo dia às 8h (São Paulo):
 * para cada professor aprovado e com o plano em dia, monta a lista de "Cobranças de hoje"
 * com as MESMAS regras do app (js/regras) e manda uma notificação para os aparelhos
 * que ele ativou em Ajustes > Aviso no celular.
 *
 * Só lê os dados: não cria mensalidade nem registra envio.
 * A chave do Firebase vem do segredo FIREBASE_SERVICE_ACCOUNT do GitHub (nunca fica no código).
 * Teste sem enviar nada: SIMULAR=1 node scripts/avisos-diarios.js
 */
const path = require("path");
const admin = require("firebase-admin");

global.window = global;
require(path.join(__dirname, "../js/config.js"));
const RegrasMensalidades = (global.RegrasMensalidades = require("../js/regras/mensalidades.js"));
const RegrasCobrancas = require("../js/regras/cobrancas.js");
const RegrasAssinatura = require("../js/regras/assinatura.js");
const RegrasAvisos = require("../js/regras/avisos.js");

const SIMULAR = process.env.SIMULAR === "1";
const SITE = process.env.SITE_URL || "https://du-edu-duarte.github.io/ecd-em-dia/";

function hojeSP() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
const isoDe = (ts) => (ts && ts.toDate ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(ts.toDate()) : null);
const lista = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

async function main() {
  const chave = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || "demo-ecd" }); // teste local no emulador
  } else if (!chave) {
    console.log("Segredo FIREBASE_SERVICE_ACCOUNT não configurado no GitHub. Nada enviado.");
    return;
  } else {
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(chave)) });
  }
  const db = admin.firestore();
  const hoje = hojeSP();
  const [a, m, d] = hoje.split("-").map(Number);
  const limite = new Date(Date.UTC(a, m - 1, d - 60)).toISOString().slice(0, 10);
  const adminEmail = ECD_CONFIG.emailAdmin.toLowerCase();
  let enviados = 0;

  const professores = lista(await db.collection("professores").where("status", "==", "ativo").get());
  for (const prof of professores) {
    if ((prof.email || "").toLowerCase() === adminEmail) continue;
    if (RegrasAssinatura.situacao(prof.plano, hoje, ECD_CONFIG.assinatura).codigo === "vencido") continue;
    const ref = db.collection("professores").doc(prof.id);
    const aparelhos = lista(await ref.collection("aparelhos").where("ativo", "==", true).get());
    if (!aparelhos.length) continue;

    const alunos = lista(await ref.collection("alunos").get()).map((x) => ({ ...x, cadastradoEm: isoDe(x.criadoEm) }));
    const existentes = lista(await ref.collection("mensalidades").get());
    const envios = lista(await ref.collection("envios").where("dia", ">=", limite).get());
    const mensalidades = RegrasAvisos.completar(existentes, alunos, hoje, RegrasMensalidades);
    const grupos = RegrasCobrancas.deHoje(mensalidades, alunos, envios, hoje);
    const aviso = RegrasAvisos.montar(grupos, hoje, RegrasMensalidades);
    if (!aviso) { console.log(`${prof.id}: nada para cobrar hoje.`); continue; }

    console.log(`${prof.id}: ${aviso.titulo} (${aparelhos.length} aparelho(s))`);
    if (SIMULAR) { console.log(`  ${aviso.corpo}`); continue; }
    for (const ap of aparelhos) {
      try {
        await admin.messaging().send({
          token: ap.token,
          data: { titulo: aviso.titulo, corpo: aviso.corpo, link: "index.html#/cobrancas" },
          webpush: { headers: { Urgency: "high", TTL: "43200" }, fcmOptions: { link: `${SITE}#/cobrancas` } },
        });
        enviados++;
      } catch (erro) {
        console.log(`  falhou em um aparelho: ${erro.code || erro.message}`);
        // Aparelho desinstalou ou trocou de código: tira da lista
        if (["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(erro.code)) {
          await ref.collection("aparelhos").doc(ap.id).delete();
        }
      }
    }
  }
  console.log(`Pronto: ${enviados} aviso(s) enviado(s) em ${hoje}.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
