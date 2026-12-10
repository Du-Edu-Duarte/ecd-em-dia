/*
 * servicos/avisos.js
 * Liga e desliga o aviso diário no celular (notificação "3 cobranças para hoje").
 * O aparelho pede permissão, o Firebase Cloud Messaging dá um código (token) para ele,
 * e o código fica em professores/{uid}/aparelhos. Todo dia às 8h o robô do GitHub
 * (scripts/avisos-diarios.js) manda o aviso para esses aparelhos.
 * A chave vapidKey (js/config.js) é pública: só identifica o projeto, como a apiKey.
 */
const Avisos = {
  configurado() {
    return !!((ECD_CONFIG.avisos || {}).vapidKey) && typeof firebase !== "undefined" && !!firebase.messaging;
  },

  // O navegador consegue receber notificação? (iPhone: só com o app na tela de início)
  suportado() {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  },

  permissao() {
    return "Notification" in window ? Notification.permission : "unsupported";
  },

  idDoAparelho(token) {
    return token.replace(/[^A-Za-z0-9_-]/g, "").slice(-60); // sem barras, tamanho fixo
  },

  async token() {
    const reg = await navigator.serviceWorker.ready;
    return firebase.messaging().getToken({ vapidKey: ECD_CONFIG.avisos.vapidKey, serviceWorkerRegistration: reg });
  },

  async ativar() {
    const permissao = await Notification.requestPermission();
    if (permissao !== "granted") throw Object.assign(new Error("negado"), { mensagem:
      "O celular não deixou mostrar avisos. Libere as notificações do app nas configurações do celular e tente de novo." });
    const token = await this.token();
    if (!token) throw Object.assign(new Error("sem token"), { mensagem: "Não foi possível ativar agora. Tente de novo em alguns minutos." });
    await Dados.colecao("aparelhos").doc(this.idDoAparelho(token)).set({
      token, ativo: true, aparelho: navigator.userAgent.slice(0, 160),
      criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
    });
    try { localStorage.setItem("ecd-avisos", this.idDoAparelho(token)); } catch (e) { /* sem armazenamento */ }
  },

  async desativar() {
    let id = null;
    try { id = localStorage.getItem("ecd-avisos"); } catch (e) { /* sem armazenamento */ }
    try {
      const token = await this.token();
      if (token) { id = this.idDoAparelho(token); await firebase.messaging().deleteToken(); }
    } catch (e) { console.error(e); }
    if (id) await Dados.colecao("aparelhos").doc(id).delete();
    try { localStorage.removeItem("ecd-avisos"); } catch (e) { /* sem armazenamento */ }
  },

  ativoNeste() {
    try { return this.permissao() === "granted" && !!localStorage.getItem("ecd-avisos"); } catch (e) { return false; }
  },
};
