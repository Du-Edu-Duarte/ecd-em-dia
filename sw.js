/*
 * sw.js (service worker)
 * É o que deixa o sistema ser instalado como aplicativo e abrir mesmo com internet fraca.
 *
 * Arquivos do próprio sistema: tenta a internet primeiro (assim cada atualização no
 * GitHub Pages chega na hora) e, se estiver sem sinal, usa a cópia guardada.
 * Firebase e fonte: vêm de endereços com versão fixa, então a cópia guardada serve.
 * Os dados (Firestore) e o login NÃO passam por aqui: quem cuida deles é o Firebase.
 *
 * Criou um arquivo novo em js/? Coloque também na lista ARQUIVOS e mude a VERSAO.
 * (O teste testes/pwa.test.js avisa se algum arquivo do index.html ficou de fora.)
 */
const VERSAO = "ecd-em-dia-v5";

const ARQUIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/estilo.css",
  "img/icone-192.png",
  "img/icone-512.png",
  "img/apple-touch-icon.png",
  "img/favicon-32.png",
  "js/config.js",
  "js/firebase-config.js",
  "js/formato.js",
  "js/icones.js",
  "js/servicos/acesso.js",
  "js/servicos/dados.js",
  "js/regras/turmas.js",
  "js/regras/alunos.js",
  "js/regras/mensalidades.js",
  "js/regras/mensagens.js",
  "js/regras/formas.js",
  "js/regras/planos.js",
  "js/regras/marca.js",
  "js/regras/assinatura.js",
  "js/regras/cobrancas.js",
  "js/regras/painel.js",
  "js/regras/relatorios.js",
  "js/servicos/pagamento.js",
  "js/servicos/envio.js",
  "js/regras/avisos.js",
  "js/servicos/avisos.js",
  "js/telas-acesso.js",
  "js/telas/aulas.js",
  "js/telas/alunos.js",
  "js/telas/mensalidades.js",
  "js/telas/ajustes.js",
  "js/telas/cobrancas.js",
  "js/telas/painel.js",
  "js/telas/relatorios.js",
  "js/telas/primeiro-acesso.js",
  "js/telas/contas.js",
  "js/telas.js",
  "js/app.js",
];

// Endereços de fora que podem ser guardados (têm versão fixa ou mudam pouco)
const DE_FORA = [/^https:\/\/www\.gstatic\.com\/firebasejs\//, /^https:\/\/fonts\.(googleapis|gstatic)\.com\//];

self.addEventListener("install", (e) => {
  // cache: "reload" ignora a cópia do navegador e baixa a versão nova de verdade
  e.waitUntil(caches.open(VERSAO)
    .then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

// Apaga as cópias de versões antigas
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Arquivos do sistema: internet primeiro, cópia guardada se cair
  if (url.origin === self.location.origin) {
    e.respondWith(
      // cache: "no-cache" faz o navegador sempre conferir no GitHub se o arquivo mudou
      // (sem isso, o celular podia ficar com o JavaScript antigo depois de uma atualização)
      fetch(req, { cache: "no-cache" })
        .then((resp) => {
          if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
          return resp;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then((r) => r || (req.mode === "navigate" ? caches.match("index.html") : undefined)))
    );
    return;
  }

  // Firebase (scripts) e fonte: cópia guardada primeiro
  if (DE_FORA.some((r) => r.test(req.url))) {
    e.respondWith(
      caches.match(req).then((r) => r || fetch(req).then((resp) => {
        if (resp.ok || resp.type === "opaque") { const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
        return resp;
      }))
    );
  }
  // Todo o resto (login e dados do Firebase) vai direto, sem passar pela cópia
});

/*
 * Aviso diário no celular ("3 cobranças para hoje"). Quem manda é o robô do GitHub
 * (scripts/avisos-diarios.js) pelo Firebase Cloud Messaging. Aqui só mostramos a
 * notificação e, ao tocar, abrimos o sistema em Cobranças de hoje.
 */
self.addEventListener("push", (e) => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (erro) { p = { data: { corpo: e.data ? e.data.text() : "" } }; }
  const d = p.data || p.notification || p;
  const titulo = d.titulo || d.title || "ECD Em Dia";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.corpo || d.body || "Toque para ver as cobranças de hoje.",
    icon: "img/icone-192.png",
    badge: "img/favicon-32.png",
    tag: "cobrancas-do-dia", // um aviso por dia: o novo substitui o anterior
    renotify: true,
    data: { link: d.link || "index.html#/cobrancas" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = new URL((e.notification.data || {}).link || "index.html#/cobrancas", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((abertas) => {
    const aberta = abertas.find((c) => c.url.startsWith(self.registration.scope));
    if (aberta) return aberta.focus().then((c) => (c && c.navigate ? c.navigate(destino) : c));
    return self.clients.openWindow(destino);
  }));
});
