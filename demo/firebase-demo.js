/*
 * demo/firebase-demo.js
 * Versão de DEMONSTRAÇÃO: substitui o Firebase por uma imitação simples que guarda
 * tudo no próprio navegador (localStorage). Não há login, não há servidor e nada
 * sai do aparelho. O resto do sistema (telas e regras) é exatamente o mesmo do real.
 *
 * Só imita o que o ECD Em Dia usa: auth (usuário fixo), coleções, documentos,
 * where ("==" e ">="), onSnapshot, batch, serverTimestamp e Timestamp.
 */
(function () {
  const CHAVE = "ecd-em-dia-demo-v1";
  const UID = "demo";

  /* ---------- Datas no formato do Firestore ---------- */
  class Timestamp {
    constructor(ms) { this.ms = ms; this.seconds = Math.floor(ms / 1000); this.nanoseconds = 0; }
    toDate() { return new Date(this.ms); }
    toMillis() { return this.ms; }
    static now() { return new Timestamp(Date.now()); }
    static fromDate(d) { return new Timestamp(d.getTime()); }
  }
  const AGORA = { __agora: true }; // marcador de serverTimestamp

  // Grava datas como {__ts: ms} e volta a ser Timestamp ao ler
  function paraGuardar(v) {
    if (v === AGORA) return { __ts: Date.now() };
    if (v instanceof Timestamp) return { __ts: v.ms };
    if (Array.isArray(v)) return v.map(paraGuardar);
    if (v && typeof v === "object") {
      const o = {};
      Object.keys(v).forEach((k) => { if (v[k] !== undefined) o[k] = paraGuardar(v[k]); });
      return o;
    }
    return v;
  }
  function paraLer(v) {
    if (Array.isArray(v)) return v.map(paraLer);
    if (v && typeof v === "object") {
      if (typeof v.__ts === "number") return new Timestamp(v.__ts);
      const o = {};
      Object.keys(v).forEach((k) => { o[k] = paraLer(v[k]); });
      return o;
    }
    return v;
  }

  /* ---------- Banco em memória, salvo no navegador ---------- */
  // Estrutura: { "professores/demo": {...}, "professores/demo/alunos/abc": {...}, ... }
  let banco = null;
  function carregar() {
    if (banco) return banco;
    try { banco = JSON.parse(localStorage.getItem(CHAVE) || "null"); } catch (e) { banco = null; }
    if (!banco) {
      banco = {};
      window.DEMO_SEMENTE(gravarDireto); // dados de exemplo (demo/dados-demo.js)
      persistir();
    }
    return banco;
  }
  function persistir() {
    try { localStorage.setItem(CHAVE, JSON.stringify(banco)); } catch (e) { /* sem armazenamento: fica só nesta aba */ }
  }
  function gravarDireto(caminho, dados) { banco[caminho] = paraGuardar(dados); }

  const ouvintes = new Set();
  function avisar() {
    persistir();
    setTimeout(() => ouvintes.forEach((o) => o()), 0);
  }

  let contador = 0;
  function novoId() { contador++; return Date.now().toString(36) + contador.toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ---------- Documentos e coleções ---------- */
  class DocSnap {
    constructor(ref, dados) { this.ref = ref; this.id = ref.id; this.exists = dados !== undefined; this._d = dados; }
    data() { return this._d === undefined ? undefined : paraLer(this._d); }
  }

  class DocRef {
    constructor(caminho) { this.path = caminho; this.id = caminho.split("/").pop(); }
    collection(nome) { return new Consulta(`${this.path}/${nome}`); }
    async get() { carregar(); return new DocSnap(this, banco[this.path]); }
    async set(dados) { carregar(); banco[this.path] = paraGuardar(dados); avisar(); }
    async update(campos) {
      carregar();
      if (!banco[this.path]) { const e = new Error("Documento não existe"); e.code = "not-found"; throw e; }
      banco[this.path] = { ...banco[this.path], ...paraGuardar(campos) };
      avisar();
    }
    async delete() { carregar(); delete banco[this.path]; avisar(); }
  }

  class Consulta {
    constructor(caminho, filtros) { this.caminho = caminho; this.filtros = filtros || []; }
    doc(id) { return new DocRef(`${this.caminho}/${id || novoId()}`); }
    where(campo, op, valor) { return new Consulta(this.caminho, [...this.filtros, { campo, op, valor }]); }
    async add(dados) { const ref = this.doc(); await ref.set(dados); return ref; }
    _docs() {
      carregar();
      const prefixo = this.caminho + "/";
      return Object.keys(banco)
        .filter((k) => k.startsWith(prefixo) && !k.slice(prefixo.length).includes("/"))
        .filter((k) => this.filtros.every(({ campo, op, valor }) => {
          const v = banco[k][campo];
          if (op === "==") return v === valor;
          if (op === ">=") return v >= valor;
          if (op === "<=") return v <= valor;
          return true;
        }))
        .map((k) => new DocSnap(new DocRef(k), banco[k]));
    }
    async get() { const docs = this._docs(); return { docs, size: docs.length, empty: !docs.length }; }
    onSnapshot(aoMudar) {
      const disparar = () => { const docs = this._docs(); aoMudar({ docs, size: docs.length, empty: !docs.length }); };
      ouvintes.add(disparar);
      setTimeout(disparar, 0);
      return () => ouvintes.delete(disparar);
    }
  }

  function firestore() {
    return {
      collection: (nome) => new Consulta(nome),
      batch() {
        const ops = [];
        return {
          set: (ref, d) => ops.push(() => { banco[ref.path] = paraGuardar(d); }),
          update: (ref, d) => ops.push(() => { banco[ref.path] = { ...(banco[ref.path] || {}), ...paraGuardar(d) }; }),
          delete: (ref) => ops.push(() => { delete banco[ref.path]; }),
          async commit() { carregar(); ops.forEach((f) => f()); avisar(); },
        };
      },
    };
  }
  firestore.FieldValue = { serverTimestamp: () => AGORA };
  firestore.Timestamp = Timestamp;

  /* ---------- Login fixo: o professor de exemplo já entra direto ---------- */
  const usuario = {
    uid: UID, email: "professor@demonstracao.local", emailVerified: true, displayName: "Professor",
    async reload() {}, async getIdToken() { return "demo"; }, async updateProfile() {}, async sendEmailVerification() {},
  };
  function auth() {
    return {
      languageCode: "pt",
      currentUser: usuario,
      onAuthStateChanged(cb) { carregar(); setTimeout(() => cb(usuario), 0); return () => {}; },
      async signOut() { window.DEMO_RECOMECAR(); },
      async signInWithEmailAndPassword() { return { user: usuario }; },
    };
  }

  window.firebase = { initializeApp() {}, auth, firestore };

  // Apaga o que foi mexido e volta aos dados de exemplo
  window.DEMO_RECOMECAR = function () {
    try { localStorage.removeItem(CHAVE); } catch (e) { /* nada a apagar */ }
    location.hash = "#/painel";
    location.reload();
  };

  // Links do WhatsApp: na demonstração, os números dos alunos são inventados.
  // O link abre o WhatsApp com a mensagem pronta, sem número, para escolher a conversa.
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="https://wa.me/"]');
    if (!a) return;
    const contatoECD = (window.ECD_CONFIG && ECD_CONFIG.contatoECD && ECD_CONFIG.contatoECD.whatsapp) || "";
    if (contatoECD && a.href.startsWith(`https://wa.me/55${contatoECD}`)) return; // contato da ECD é real
    a.href = a.href.replace(/^https:\/\/wa\.me\/\d+/, "https://wa.me/");
  }, true);
})();
