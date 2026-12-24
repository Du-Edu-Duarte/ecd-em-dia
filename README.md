# ECD Em Dia

Sistema da ECD Tecnologia para um professor de treino cadastrar alunos e cobrar mensalidades.
HTML, CSS e JavaScript puro, publicado no GitHub Pages.

## Estrutura

```
ecd-em-dia/
├── index.html        página única: topo, menus e área onde as telas aparecem
├── css/
│   └── estilo.css    visual ECD, mobile first (celular primeiro, computador no fim)
├── firestore.rules   regras de segurança do Firestore (quem pode ler e gravar o quê)
├── firebase.json     diz ao Firebase CLI onde estão as regras
├── js/
│   ├── config.js     nome do sistema, cores, e-mail do administrador e campos extras do cadastro
│   ├── firebase-config.js  dados públicos do projeto Firebase (não é senha)
│   ├── servicos/
│   │   ├── envio.js  monta a mensagem e o link do WhatsApp e registra cada envio (fase 2: envio automático)
│   │   ├── pagamento.js  de onde vem o {link} da mensagem (fase 1: dados do professor; fase 2: meio de pagamento)
│   │   ├── dados.js  ler, gravar e "ouvir" os dados do professor (sincroniza celular e computador)
│   │   └── acesso.js login, cadastro, confirmação de e-mail, aprovação (único arquivo que fala com o Firebase Auth)
│   ├── regras/
│   │   ├── turmas.js dias da semana, validação, dias por semana e treinos no mês (só cálculo)
│   │   ├── alunos.js WhatsApp, CPF, valor em R$, validação, busca e ocupação das turmas
│   │   ├── mensalidades.js vencimento (31 em fevereiro), situação, geração, pagamentos, multa e juros
│   │   ├── mensagens.js textos padrão dos lembretes (D-5, D-1, no dia, atraso) e troca das variáveis
│   │   ├── painel.js cartões, filtros por aluno e próximos vencimentos do Painel
│   │   ├── relatorios.js recebido x a receber, inadimplência, alunos por turma e a planilha CSV
│   │   └── cobrancas.js quem cobrar hoje (régua D-5, D-1, no dia, atraso) e se já foi enviado
│   ├── telas/
│   │   ├── painel.js tela inicial: cartões do mês, alunos com filtros e próximos vencimentos
│   │   ├── relatorios.js tela Relatórios do mês, com planilha (Excel) e PDF
│   │   ├── primeiro-acesso.js guia de 8 passos (abre sozinho na 1ª vez) e como instalar no celular
│   │   ├── aulas.js  tela Aulas e horários
│   │   ├── alunos.js tela Alunos: lista, ficha, novo e editar (#/alunos, #/alunos/ID, #/alunos/ID/editar)
│   │   ├── mensalidades.js tela Mensalidades: mês, resumo, filtros e registrar pagamento
│   │   ├── ajustes.js tela Ajustes: dados, formas de pagamento, textos, multa e juros, tema P&B
│   │   └── cobrancas.js tela Cobranças de hoje, com o botão Enviar no WhatsApp
│   ├── telas-acesso.js  telas Entrar, Criar conta, Esqueci a senha, Confirme seu e-mail, Aguardando aprovação
│   ├── formato.js    datas dd/mm/aaaa, valores em R$, "hoje" no fuso de São Paulo
│   ├── icones.js     ícones de traço (SVG), todos da mesma família
│   ├── telas.js      lista das telas, o desenho de cada uma e a tela Contas (administrador)
│   └── app.js        aplica o config, monta os menus e troca de tela pelo endereço (#/alunos)
├── testes/           testes das regras: node --test testes/*.test.js
├── manifest.webmanifest  nome, cores e ícones do app instalado (PWA)
├── sw.js             service worker: guarda os arquivos para abrir rápido e sem internet
└── img/              ícones do app: icone.svg é a fonte; PNG 192, 512, maskable, apple-touch-icon e favicon
```

## Rodar no computador

Abra a pasta no VS Code e use a extensão **Live Server** (botão "Go Live").
O login precisa do `js/firebase-config.js` preenchido. Sem ele, o sistema mostra o aviso "Firebase não configurado".

## Publicar no GitHub Pages

1. Crie o repositório no GitHub e suba os arquivos desta pasta (o `index.html` na raiz).
2. No repositório: **Settings > Pages > Branch: main / (root) > Save**.
3. Em 1 ou 2 minutos o endereço fica `https://du-edu-duarte.github.io/ecd-em-dia/`.

## Como funciona o acesso

1. A pessoa cria a conta (nome, setor, e-mail, WhatsApp e senha) e recebe um e-mail de confirmação.
2. Depois de confirmar o e-mail, a conta fica **Aguardando aprovação**.
3. O administrador (e-mail em `js/config.js` e em `firestore.rules`) entra, abre **Mais > Contas** e toca em **Aprovar**.
4. Só então o professor vê as telas do sistema. Quem bloqueia de verdade é o `firestore.rules`: conta pendente ou bloqueada não lê nem grava nenhum dado, mesmo mexendo no código do navegador.

## Como as mensalidades nascem

- Cada aluno **ativo** tem uma mensalidade por mês, com o valor e o dia de vencimento do cadastro. Se o mês não tem o dia (31 em fevereiro), vence no último dia.
- O sistema cria as que faltam ao entrar, ao abrir Mensalidades e ao salvar um aluno: do mês em que o aluno foi cadastrado até o mês atual, mais o mês seguinte se vencer em até 5 dias.
- A primeira mensalidade é a do mês de início, mesmo que o vencimento daquele mês já tenha passado (para marcar como paga quem já pagou ou cobrar quem está atrasado).
- Situação: **Paga**, **Vence em até 5 dias**, **Vence hoje**, **Atrasada** (a partir do dia seguinte ao vencimento) ou **Em aberto**. Pagamento parcial deixa o saldo devedor.
- Na fase 2, a mesma regra (`js/regras/mensalidades.js`) passa a rodar numa tarefa agendada no servidor.

## Como funcionam as cobranças

- **Cobranças de hoje** mostra quem está a 5 dias do vencimento, a 1 dia, vence hoje ou está atrasado. Quem já pagou, está trancado/inativo ou com os lembretes desligados não aparece.
- **Enviar no WhatsApp** abre a conversa com o texto do lembrete (de Ajustes) e a forma de pagamento já preenchidos. O professor só confirma o envio no WhatsApp.
- Cada toque fica registrado em `professores/{uid}/envios` com data e hora. O cartão passa para "Enviar de novo" e mostra a última cobrança.
- O botão **Cobrar** na mensalidade faz o mesmo a qualquer momento, fora da régua.
- Atrasados aparecem no dia seguinte ao vencimento e depois a cada 2 dias (contados da última cobrança), até o pagamento. Se o professor pular um dia, o aluno aparece no seguinte. O intervalo fica em `RegrasCobrancas.REPETIR_ATRASO`.
- Na fase 2, `js/servicos/envio.js` passa a enviar sozinho pelo servidor, gravando o mesmo registro.

## Busca rápida

- Alunos, Cobranças de hoje, Mensalidades e Painel têm o campo **Buscar por nome ou WhatsApp**.
- Não precisa de acento nem do nome inteiro: "joao", "costa jo" ou 4 números do WhatsApp já acham "João Pedro Costa".
- Em Mensalidades e no Painel, enquanto há algo digitado, a busca procura em todos (ignora o filtro escolhido).
- O campo e as regras ficam em `js/formato.js` (`Busca`) e `RegrasAlunos.combina`.

## Aviso diário no celular

- Todo dia às 8h chega uma notificação no celular do professor, por exemplo "3 cobranças para hoje: Carla venceu há 2 dias · Eduardo vence hoje · Bruno vence amanhã". Tocando, abre **Cobranças de hoje**.
- O professor liga em **Ajustes > Aviso no celular > Ativar avisos**. No iPhone, só com o app instalado na tela de início (iOS 16.4 ou mais novo).
- Quem envia é o robô `.github/workflows/avisos-diarios.yml` (GitHub Actions, gratuito), que roda `scripts/avisos-diarios.js` com as mesmas regras do app e só lê os dados. Pelo Firebase Cloud Messaging, também gratuito. Não usa Cloud Functions, que exigem o plano pago.
- Configuração (uma vez):
  1. `vapidKey` em `js/config.js`: Firebase > Configurações do projeto > Cloud Messaging > Certificados push da Web > Gerar par de chaves. É pública.
  2. Segredo `FIREBASE_SERVICE_ACCOUNT` no GitHub (Settings > Secrets and variables > Actions), com o conteúdo do JSON de Firebase > Configurações do projeto > Contas de serviço > Gerar nova chave privada. **Nunca** coloque esse JSON no código.
- Testar na hora: GitHub > Actions > Avisos diários > Run workflow. Sem enviar nada: `SIMULAR=1 node scripts/avisos-diarios.js`.
- O GitHub pausa robôs agendados depois de 60 dias sem nenhuma mudança no repositório e manda um e-mail para religar.

## O Painel

- Cartões: **a receber no mês** e **recebido no mês** (mensalidades do mês atual), **em atraso** (de todos os meses, em R$ e quantidade) e **alunos ativos**.
- Atalho para as Cobranças de hoje com quantos lembretes faltam enviar.
- Alunos com os filtros Pendentes, Em dia (sem atraso), Vence hoje, Vence em 5 dias e Atrasados. Em cada um: **Cobrar**, **Registrar pagamento** e WhatsApp direto.
- Próximos vencimentos ainda não pagos, agrupados por dia.

## Relatórios

- Escolha o mês nas setas (`#/relatorios/2026-10` abre outubro).
- Recebido x a receber, recebido por forma de pagamento, inadimplência do mês (% do previsto que está atrasado), quem está devendo hoje (todos os meses) e alunos por turma.
- **Baixar planilha (Excel)**: arquivo CSV com separador `;` e centavos com vírgula, que o Excel em português abre direto e com acentos.
- **Salvar em PDF**: abre a janela de impressão; escolha "Salvar como PDF". Sai só o relatório, sem menus, com o nome do professor e a data.

## Aplicativo instalável (PWA) e Primeiro acesso

- O `manifest.webmanifest` e o `sw.js` deixam instalar o sistema na tela inicial do celular (Android pelo Chrome, iPhone pelo Safari em Compartilhar > Adicionar à Tela de Início) e no computador.
- O service worker busca sempre a versão nova na internet e só usa a cópia guardada quando está sem sinal. Ele sempre confere no servidor se o arquivo mudou e, quando sai uma versão nova, o app se recarrega sozinho uma vez. Os dados e o login não passam por ele.
- **Criou um arquivo novo em `js/`?** Coloque-o também na lista `ARQUIVOS` do `sw.js` e mude a `VERSAO` (ex.: `ecd-em-dia-v5`). O teste `testes/pwa.test.js` avisa se esquecer.
- Mudou o nome ou as cores em `js/config.js`? Mude também no `manifest.webmanifest` e gere os ícones de novo a partir de `img/icone.svg`.
- Na primeira vez que o professor entra, abre o guia **Primeiro acesso** (8 passos, um por tela). O passo 2 já grava o nome, o WhatsApp e a chave Pix. Quando ele conclui ou pula, o perfil ganha `guiaVisto: true` e o guia não abre mais sozinho; ele continua em **Mais > Primeiro acesso**.

## Formas de pagamento (Ajustes)

- O professor cadastra quantas formas quiser (até 10), e nenhuma é obrigatória: chave Pix, Pix copia e cola ou link do Pix, link de pagamento (cartão), link de boleto e "outra" (ex.: transferência).
- Links precisam começar com `https://`. A regra fica em `js/regras/formas.js`.
- Na ficha do aluno, "Forma de pagamento na cobrança" escolhe se a mensagem leva todas as formas ou só uma.
- Perfis antigos (campo `formasPagamento` com pix, linkCartao e linkBoleto) são lidos e convertidos sozinhos.

## Planos dos alunos (Ajustes)

- O professor monta os planos dele: vezes por semana (1x a 7x), período (mensal, trimestral, semestral ou anual) e valor. Ex.: "3x por semana · Trimestral · R$ 420,00".
- No cadastro do aluno, escolher o plano preenche o período e o valor. Também dá para usar "Sem plano (valor livre)".
- Aluno trimestral tem uma cobrança a cada 3 meses, semestral a cada 6 e anual a cada 12, contando a partir do mês de início.
- **Aluno que já tinha pago o plano antes do cadastro:** preencha a "Data do último pagamento" (campo `ultimoPagamento`, aparece só em planos de mais de um mês). A próxima cobrança passa a ser no fim do período pago (trimestral pago em novembro volta em fevereiro), e as mensalidades sem pagamento que caem nesse período são apagadas.
- Se o aluno está em mais aulas por semana do que o plano permite, a ficha avisa. Regra em `js/regras/planos.js`.

## Marca do professor (Ajustes > Sua marca e aparência)

- O professor envia o logo (PNG, JPG ou WEBP). O sistema diminui a imagem no próprio aparelho (até 256 px) e guarda no perfil, porque o Firebase Storage exige plano pago.
- Ao enviar o logo, o sistema sugere as cores do topo e de destaque. O professor pode trocar ou voltar às cores do ECD Em Dia.
- As cores só são aceitas com contraste bom para leitura (regra em `js/regras/marca.js`). O tema P&B continua por cima de tudo.
- O logo aparece no topo e no PDF dos relatórios.

## Plano do sistema (Mais > Contas e planos, só administrador)

- Mostra cada professor com a situação do plano: **Sem plano**, **Em dia**, **Vence em breve**, **Vencido, ainda liberado** e **Vencido, travado**, com barra de tempo e dias que faltam.
- **Liberar plano / Renovar plano**: escolha 1, 3, 6 ou 12 meses e o valor. Se ainda está em dia, a renovação soma a partir do fim do plano atual. Tudo fica no histórico.
- **Cobrar renovação** abre o WhatsApp do professor com a mensagem pronta e anota a data da cobrança.
- Cartões no alto: em dia, vencidos, pendentes de aprovação e receita prevista no ano. Filtros por situação.
- Prazos em `js/config.js` > `assinatura`: `diasAviso` (15, quando começa a faixa "seu plano vence em...") e `diasTolerancia` (7, dias liberado depois do vencimento; `null` só avisa e nunca trava).
- Quem trava de verdade é o `firestore.rules` (campo `plano.travaEm`): depois dessa data o professor não lê nem grava nada, e vê a tela "Seu plano venceu" com o contato de `contatoECD`.
- Conta sem plano não tem prazo (cortesia). Mudou o `firestore.rules`? Publique de novo no console do Firebase.

## Demonstração sem cadastro (`demo/`)

- Endereço: `https://du-edu-duarte.github.io/ecd-em-dia/demo/`. Abre direto, sem login, para mostrar o sistema a um cliente.
- Usa as mesmas telas e regras do sistema real. Só troca o Firebase por uma imitação (`demo/firebase-demo.js`) que guarda tudo no navegador de quem abriu. Nada vai para o Firebase.
- Os dados de exemplo ficam em `demo/dados-demo.js`: marca do Funcional do Thalison, 3 turmas, 7 planos e 12 alunos fictícios, com datas calculadas a partir de hoje.
- Links do WhatsApp abrem sem número (os números dos alunos são inventados). O botão **Recomeçar** volta aos dados de exemplo.
- Para outro cliente, troque o perfil, os planos e o logo em `demo/dados-demo.js`.

## Etapas da Fase 1

1. Base e visual (feita)
2. Firebase e acesso (feita)
3. Aulas e horários (feita)
4. Alunos (feita)
5. Mensalidades (feita)
6. Ajustes (feita)
7. Botão Cobrar e Cobranças de hoje (feita)
8. Painel (feita)
9. Relatórios (feita)
10. PWA e Primeiro acesso (feita)
