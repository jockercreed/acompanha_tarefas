# Acompanha — como colocar no ar (GitHub + Vercel + Supabase)

Sistema simples para acompanhar tarefas: o quê, por quê e como, responsável/equipe,
prazos, pausas, dashboard, relatórios e Excel. Funciona como app no celular (PWA).
Não depende do Claude nem de servidor próprio: só dos 3 serviços abaixo (todos têm plano grátis para começar).

## 1. Supabase (banco + login)

1. Crie um projeto em https://supabase.com.
2. Abra **SQL Editor → New query**, cole todo o conteúdo de `supabase.sql` e clique **Run**.
   (Cria as tabelas, as regras de segurança por empresa e o tempo real.)
3. Em **Authentication → Providers → Email**: deixe **Confirm email LIGADO** (é o que impede que
   alguém entre na empresa dos outros usando e-mail alheio).
4. Em **Authentication → URL Configuration**: coloque em **Site URL** o endereço final do seu site
   (ex.: `https://acompanha.vercel.app` ou seu domínio) e adicione o mesmo em **Redirect URLs**.
   É para onde vão os links de confirmação e de "esqueci a senha".
5. Em **Project Settings → API**, copie **Project URL** e a chave **anon public**.

> **Já instalou uma versão anterior?** Não rode o `supabase.sql` de novo. Abra o SQL Editor, cole o conteúdo de
> `atualizar-banco.sql` e clique **Run**. Ele acrescenta departamentos, perfil Supervisor, regras da empresa,
> comentários, fotos e a proteção de conferência no banco. Mantém todos os dados. Pode rodar mais de uma vez.

## 2. Configurar o app

Abra `supabase-config.js` e preencha:

```js
window.APP_NAME = 'Acompanha';           // nome que aparece no app (troque para a sua marca)
window.SUPABASE_CONFIG = {
  url: 'https://SEU-PROJETO.supabase.co',
  anonKey: 'SUA-CHAVE-ANON-PUBLIC'
};
```

A chave `anon` é pública por natureza; quem protege os dados são as regras (RLS) do `supabase.sql`.
**Nunca** coloque a chave `service_role` no app.

Sem preencher (`SUPABASE_CONFIG = null`) o app abre em **modo demonstração**: tudo fica só no
navegador da pessoa, sem login de verdade. Serve para testar/mostrar.

## 3. Publicar (GitHub + Vercel)

1. Suba esta pasta para um repositório no GitHub.
2. Na Vercel: **Add New → Project**, escolha o repositório. Não precisa de build:
   Framework = *Other*, Build Command vazio, Output Directory = raiz (`.`).
3. Deploy. Abra o endereço no celular e use "Instalar app" / "Adicionar à tela inicial".

## 4. Primeiro acesso e usuários

- Quem cria a conta **com o nome da empresa** vira o **gestor** dessa empresa (cada empresa é isolada das outras).
  Você pode vender para vários provedores/empresas: cada um cria a sua conta e só vê os próprios dados.
- Para trazer a equipe: gestor vai em **Configurações → Convidar usuário**, informa nome e e-mail.
  A pessoa abre o site, toca em **Criar conta**, deixa o campo da empresa em branco, usa **aquele e-mail**,
  escolhe a própria senha, confirma o e-mail e já entra na empresa. Ninguém precisa compartilhar senha.
- **Modo de uso** (Configurações → Modo de uso, só gestor): **Comum** = só tarefas, prazos, pausas, relatórios, checklist,
  fotos e comentários, sem departamentos, supervisor, aceite, conferência, rotinas, quadro e desempenho por funcionário.
  **Avançado** = tudo isso. Trocar não apaga dados, e ao voltar ao Avançado as regras anteriores são restauradas.
- **Confirmações**: antes de salvar, iniciar, aprovar, mudar perfil/regra etc. o app pede confirmação
  (desligável em Configurações → Pedir confirmação nas ações; exclusões sempre pedem).
- **Campos obrigatórios ao criar tarefa**: título, data de início, início previsto (hora), data do prazo e término previsto (hora).
- Tela de carregamento com o ícone do Acompanha se desenhando em cada operação, e aviso "Logado com sucesso!" ao entrar.
- **Perfis**
  - **Funcionário**: vê e edita só as tarefas dele (as que criou, as atribuídas a ele e as de equipe dele sem responsável).
  - **Supervisor** (chefe de departamento): vê as tarefas do departamento dele, atribui só a pessoas do departamento,
    confere (aprova/devolve) e reabre tarefas.
  - **Gestor**: vê tudo e administra departamentos, equipes, pessoas, usuários, campos, regras e motivos de pausa.
  As regras valem no banco (RLS e gatilho), não só na tela.
- **Departamentos**: aba *Equipes* → Departamentos. Pessoas, equipes, usuários e tarefas podem pertencer a um departamento;
  os relatórios mostram a coluna Departamento e dá para agrupar por ele.
- **Permissões por perfil**: em *Configurações → Regras e permissões* o gestor decide se o funcionário vê o Dashboard
  (desligado por padrão) e os Relatórios. Em cada departamento (*Editar*) ele escolhe se todos do departamento veem as
  tarefas dele ou só cada um as suas.
- **Rotinas** (botão na aba Tarefas, para gestor/supervisor): tarefas que se repetem (todo dia, seg–sex, dias da semana,
  dia do mês), com responsável, checklist e horários. A tarefa do dia é criada quando um gestor/supervisor abre o app
  (não cria retroativo de dias em que ninguém abriu).
- **Quadro**: na aba Tarefas, alterne *Lista* / *Quadro* (colunas por situação).
- **Relatórios por aba:** escolha *Resumo*, *Desempenho* ou *Detalhe* — só o escolhido é carregado (mais leve, sem tudo numa página). Os filtros têm botão **Fechar**.
- **Excluir funcionário de verdade:** remove o perfil e também o login; o mesmo e-mail pode ser cadastrado de novo com nova senha gerada (rode o `atualizar-banco.sql`).
- **Desempenho por funcionário**: em Relatórios (gestor/supervisor): concluídas, pontualidade, tempo trabalhado/parado, devolvidas.
- **Aceite**: ao receber uma tarefa de outra pessoa, o responsável toca em Aceitar ou Recusar (com motivo). Só então inicia.
- **Conferência**: quando um funcionário conclui, a tarefa vai para *Em conferência*; supervisor/gestor Aprova ou
  Devolve com um comentário (volta pausada). Só supervisor/gestor reabre tarefa concluída.
- **Regras da empresa** (Configurações → Regras da empresa): ligar/desligar aceite, conferência, justificativa de
  mudança de prazo, se funcionário cria e se exclui tarefas.
- **Detalhes da tarefa** (botão em cada cartão): checklist, até 8 fotos (reduzidas no aparelho), comentários e
  histórico de alterações (quem fez o quê e quando). O sino tem a aba *Pendências*.
- **Motivos de pausa**: o gestor define a lista em *Configurações → Motivos de pausa*. Quem pausa escolhe o motivo
  (ou "Outro motivo") e pode deixar uma observação. Os relatórios somam o tempo parado por motivo.
- **Prazo**: cada tarefa tem *Data de início*, *Início previsto*, *Data do prazo* e *Término previsto (hora)*; o prazo
  pode cair em outro dia.
- **Equipes e pessoas sem login**: aba *Equipes*. Dá para escolher quem está fazendo a tarefa mesmo
  que a pessoa não tenha acesso ao sistema.
- **Campos personalizados**: aba *Campos* (Tipo de serviço, Prioridade… crie os seus).

## Dica para vender para vários clientes: e-mail próprio

O Supabase grátis envia poucos e-mails por hora (confirmação de conta e recuperação de senha). Antes de entregar
para clientes, configure um SMTP próprio (Resend, Brevo, etc.) em **Authentication → SMTP Settings** e traduza os
textos em **Authentication → Email Templates**.

## Limites que vale saber

- O histórico de alterações é gravado pelo app junto da tarefa; um usuário técnico que fale direto com a API poderia forjá-lo (as regras de conferência, porém, são impostas pelo banco).
- Fotos ficam no próprio banco (só imagens, sem PDF). Para muitos clientes/fotos, considere migrar para o Supabase Storage.
- Avisos do navegador e o sino só funcionam com o app aberto (não é notificação push em segundo plano).
- Remover um usuário tira o acesso aos dados da empresa; a conta de login dele continua existindo no Supabase
  (dá para apagar em Authentication → Users).
- Apagar um campo esconde os valores antigos dele nas tarefas.
- O cliente do Supabase é carregado do CDN jsDelivr (versão fixa 2.45.4). Para funcionar 100% offline/sem CDN,
  baixe esse arquivo para a pasta e ajuste o carregamento em `db.js`.
- O tempo real depende do Realtime do Supabase; se estiver indisponível, o app atualiza sozinho a cada 30 s.

## Novidades desta versão

- **Tipo de negócio (nichos):** ao criar a conta, o gestor escolhe padaria, loja de roupas, restaurante, salão, oficina, clínica, limpeza, obras, escritório ou geral. O sistema já cria campos, motivos de pausa e rotinas sugeridas (desativadas, para revisar). Dá para trocar em Configurações → Tipo de negócio.
- **Senha de exclusão:** o gestor define em Configurações. Com ela, qualquer exclusão (tarefas, pessoas, equipes, campos, departamentos, rotinas, usuários, fotos, comentários, motivos de pausa) pede a senha, e o banco também confere. A senha fica oculta (botão do olho) e só o gestor e quem ele liberar conseguem vê-la.
- **Supervisor gerencia a equipe:** vê só pessoas e equipes do seu departamento, convida/remove funcionários dele (cartão "Minha equipe").
- **Senha provisória:** ao cadastrar usuário o sistema gera uma senha aleatória para você repassar; no primeiro login a pessoa cria a própria senha.
- **Permissão de edição:** regra geral em Configurações e opção por tarefa ("O funcionário pode editar esta tarefa").
- **Fotos com ajuste e corte:** foto do usuário e logo da empresa (arraste e use o zoom).
- **Formulário de tarefa configurável (aba Campos):** ordem, nome, obrigatório, ocultar, aceitar datas passadas e limite de dias à frente.
- **Ajuda flutuante e tour guiado:** botão "?" com tour passo a passo, respostas rápidas e busca de dúvidas.
- **Criar conta:** primeiro pergunta se é uso pessoal (já nasce no modo Comum), empresa (você vira gestor e escolhe o nicho) ou se foi convidado.
- **Preferências por pessoa:** foto, tema e ajustes não passam mais de uma conta para outra no mesmo aparelho.
- **Vários responsáveis:** ao criar tarefa o gestor/supervisor marca uma ou mais pessoas (ou "Todos"). O sistema cria uma tarefa para cada uma, cada qual com seu próprio andamento, tempo e aceite.
- **Tour automático:** abre sozinho no primeiro acesso de cada pessoa (dá para pular); o botão "?" reabre quando quiser. O botão pode ser arrastado e gruda em qualquer borda (esquerda, direita, topo ou base).
- **Filtros de múltipla escolha e campos clicáveis:** em Tarefas e Relatórios dá para combinar situação, responsável, equipe, departamento e campos de lista. Tocar no nome da pessoa, equipe, departamento ou valor de campo no cartão aplica o filtro.
- **Duplicar tarefa:** regra em Configurações → "Funcionário pode duplicar tarefas".
- **Personalizar o visual:** temas prontos, foto ou degradê de fundo (com clareamento e desfoque), transparência e cor das janelas, cor da barra e da página e arredondamento. Cada pessoa tem o seu.
- **Segurança:** o arquivo `vercel.json` já envia cabeçalhos de proteção (CSP restritiva contra injeção de script, sem iframes, nosniff, HSTS, política de referência e de permissões). Todo texto digitado é escapado antes de aparecer na tela, imagens só aceitam `data:` ou o seu Supabase, há bloqueio de tentativas de login repetidas, senha com no mínimo 8 caracteres e o banco aplica RLS e a senha de exclusão no servidor. Mantenha o `vercel.json` na raiz do projeto ao publicar.
- **Sair sozinho por inatividade:** Configurações → Segurança (desligado por padrão).
- **Barra de navegação:** em Configurações, escolha entre acompanhar a tela ou ficar estática (rola junto com a página). A barra inferior do celular nunca é transparente.
- **Textos longos correm sozinhos** de um lado a outro (ida e volta) em vez de ficarem cortados; no celular as tabelas viram cartões, sem rolagem lateral.
- **Botão de ajuda** menor, pulsando e sempre colado numa das laterais.
- **Atalhos:** `N` cria tarefa e `/` busca. Aviso de "sem internet" no topo.
- Rode o `atualizar-banco.sql` no Supabase (pode repetir sem problema).

## Notificações push (avisos no celular com o app fechado)

Já vem pronto no código; falta ligar uma vez (10 minutos, grátis). Sem isso o app funciona normal, só não manda push.

1. No computador, na pasta do projeto, rode `node gerar-chaves-push.js`. Ele mostra uma chave **pública** e uma **privada**.
2. Em `supabase-config.js`, cole a chave pública em `window.PUSH_PUBLIC_KEY = '...'`.
3. No Vercel → Settings → Environment Variables, crie: `SUPABASE_URL` (a mesma URL do projeto), `SUPABASE_SERVICE_KEY` (Supabase → Settings → API → **service_role**, nunca coloque no código), `VAPID_PUBLIC` (chave pública), `VAPID_PRIVATE` (chave privada), `VAPID_SUBJECT` (`mailto:seu@email.com`) e `CRON_SECRET` (uma senha longa inventada). Faça um novo deploy.
4. Rode o `atualizar-banco.sql` no Supabase (cria as tabelas `push_subs` e `push_log`).
5. **Avisos de prazo (vencendo / atrasada):** crie um agendamento grátis em cron-job.org (ou similar) a cada 1 minuto chamando `https://SEU-SITE.vercel.app/api/push?a=cron` com o cabeçalho `Authorization: Bearer SEU_CRON_SECRET`. Os avisos de tarefa nova, aprovada, devolvida, aceita/recusada e para conferir não precisam disso.
6. Cada pessoa liga em Configurações → **Avisos no celular**. No iPhone, o app precisa estar instalado na tela de início (Compartilhar → Adicionar à Tela de Início).

Segurança: só gente logada da mesma empresa consegue avisar colegas; a chave service_role e a privada ficam só no Vercel.

- **Cronômetro:** em Configurações → Cronômetro das tarefas, escolha relógio (99:15:42), por extenso (4 dias 3 h 15 min 42 s) ou os dois.

## Arquivos

`api/push.js` + `api/_webpush.js` (envio de push), `gerar-chaves-push.js`, `index.html`, `styles.css`, `core.js`, `niches.js`, `tour.js`, `views.js`, `main.js`, `db.js` (acesso ao banco), `xlsx-lite.js` (Excel),
`supabase-config.js` (suas chaves), `supabase.sql` (banco novo), `atualizar-banco.sql` (quem já instalou), `sw.js` + `manifest.webmanifest` + `icons/` (PWA).

## Novidades desta versão
- **Atualize o banco**: rode `atualizar-banco.sql` no SQL Editor do Supabase (pode rodar mais de uma vez).
- **Manutenção dos dados** (Configurações): varre e limpa tarefas/vínculos órfãos de usuários excluídos. Ao excluir alguém você escolhe manter ou apagar as tarefas dele.
- **Relatórios**: cada linha do Detalhe tem botão de excluir, mesmo se o usuário não existe mais.
- **Anexos de qualquer tipo** (PDF, Excel, Word, PowerPoint, CSV, TXT, ZIP…; até 5 MB, 12 por tarefa), visíveis a quem recebe e a quem criou, com download.
- **Nova tarefa em abas**: Geral / Checklist / Anexos — checklist e arquivos já vão na criação.
- **Cronômetro**: em Configurações escolha relógio, dias/horas ou ambos (ex.: 30 dias 7 h 40 min 10 s). Aparece aviso ao salvar.
- **Tela de login**: cores fixas; no desktop mostra uma demonstração animada. Para usar um vídeo real, troque o painel `.sc` por uma tag `<video>`.

### Avisos por tarefa (sino)
- Quem recebe uma tarefa é avisado no sino (aba **Minhas tarefas**) e, com o push ativado, também no celular. Depois recebe aviso de tudo que mudar **nas tarefas atribuídas a ele**: iniciada, pausada, concluída, aprovada, reaberta, edição (prazo etc.), comentário, anexo, checklist.
- Só o responsável vê os avisos; quem fez a mudança não é avisado da própria ação. Tarefa só de equipe (sem responsável) não gera aviso individual.
- Várias atualizações da mesma tarefa aparecem juntas ("+N atualizações"). Tocar abre a tarefa e marca como lida; há "Marcar todas como lidas" e "Limpar lidas".
- Exige rodar o `atualizar-banco.sql` (cria a tabela `notifs`).
- Manutenção dos dados agora também acha tarefas mantidas como "(excluído)" e permite apagá-las.

### Tela "Hoje"
Primeira aba do menu: mostra o dia da pessoa em um só lugar — em andamento (com cronômetro ao vivo), atrasadas, para hoje, pendências (aceite/conferência) e próximos dias, com contadores no topo. Gestor e supervisor alternam entre **Minhas** e **Todas**. Para abrir o sistema nela, escolha "Tela inicial: Hoje" em Configurações.

### Ações em lote e atalhos (gestor/supervisor)
- Em **Tarefas**, botão **Selecionar** (ou tecla **S**): marque várias tarefas e use a barra inferior para mudar **responsável**, mudar a **data**, **concluir** ou **excluir** de uma vez. O histórico de cada tarefa registra "(em lote)" e o novo responsável é avisado.
- Atalhos no computador: **N** nova tarefa · **/** buscar · **S** selecionar · **G** depois **H/T/D/R/E/C** para navegar · **?** mostra a lista.
- Formulários com alterações não salvas pedem um segundo toque em Voltar, e o navegador avisa ao fechar a aba com algo pendente.

### Revisão final de segurança e robustez
- **Rode o `atualizar-banco.sql`** no SQL Editor do Supabase (pode rodar quantas vezes quiser). Ele reforça a proteção das tarefas: funcionário não consegue mudar quem criou, a trava de edição, nem passar tarefa para outra pessoa — mesmo mexendo direto na API.
- Textos enormes sem espaço (ex.: 300 letras coladas) não estouram mais a tela.
- Trocar tema/configurações e recarregar a página logo em seguida não perde mais a escolha.
- Roteiro de testes automatizados cobriu: cadastro inválido, duplo clique, ciclo iniciar/pausar/retomar/concluir, busca, editar/excluir, bloqueio por senhas erradas, injeção de HTML (XSS), cliques aleatórios e permissões no banco.

### Agenda, fila offline e e-mail
- **Agenda** (nova aba): visão Dia, Semana e Mês; toque em horário vazio para criar tarefa já com data e hora; toque na tarefa para abrir. Atalho: `g` depois `a`.
- **Fila offline**: sem internet, criar/editar/iniciar/concluir tarefas continua funcionando; as alterações ficam guardadas no aparelho (aviso no topo) e são enviadas sozinhas quando a conexão volta. Vale para tarefas e comentários; fotos/anexos, usuários e configurações precisam de internet.
- **E-mail na hora**: botão E-mail nos Detalhes da tarefa e em Relatórios; abre o seu app de e-mail com o texto pronto (sem servidor e sem custo).
- **Avisos "Tracking Prevention" no F12**: rode `node baixar-supabase.js` uma vez dentro da pasta do projeto, faça commit do arquivo `vendor/supabase.js` e coloque `window.SUPABASE_LOCAL = true;` no seu `supabase-config.js`. Só então o sistema usa essa cópia (sem a flag continua usando a CDN, e não gera erro 404 no console).
- O aviso "Banner not shown: beforeinstallpromptevent.preventDefault()" é só informativo do Chrome (o botão "Instalar app" do sistema substitui o banner). As linhas `[WOW]`/`index.iife.js` vêm de uma extensão do seu navegador, não do sistema.

### Menu em gaveta
No computador ficam à vista Hoje, Tarefas, Agenda e Dashboard; o resto (Relatórios, Equipes, Campos, Configurações) está em **Mais ▾**. No celular a barra de baixo tem 3 atalhos + **Menu**, que abre uma folha com todas as telas, tema, instalar app e sair; toque fora, no X ou em Esc para recolher.

### Erros, suporte e sincronização
- Erros técnicos (banco, rede, falhas inesperadas) **nunca** aparecem para o usuário: ele vê "Algo deu errado do nosso lado. Entre em contato com o suporte: (71) 98475-6524." (troque o número em `window.SUPPORT_PHONE`, no `supabase-config.js`). O detalhe técnico fica só no console (nível "Verbose/Debug").
- **Sincronização sem internet** (Configurações > Sincronização): o usuário escolhe *Perguntar antes de enviar* (padrão) ou *Enviar automaticamente*, e depois de quanto tempo a pergunta aparece (na hora, 1, 5, 15 ou 30 min). A pergunta lista o que foi feito, avisa se alguém mudou o mesmo item no sistema enquanto isso e oferece **Sincronizar**, **Depois** ou **Descartar**.

### Atualizações (aviso de versão nova)
- Em **Mais > Novidades** o usuário vê a versão atual, o histórico (Novidades, Melhorias, Correções) com busca, e um selo "Mais recente".
- Quando você publica uma versão nova, quem está com o sistema aberto vê um aviso no topo com **Atualizar agora** (confere ao abrir, ao voltar para a aba e a cada 10 minutos). Há também um ponto vermelho no menu.
- Para lançar: `node lancar-versao.js 1.8.0 "Nova função X" "Nova função Y" --melhoria "Ajuste Z" --correcao "Erro W"` (atualiza `core.js`, `sw.js` e `changelog.json`), depois commit e push. Pode também editar o `changelog.json` à mão; a primeira entrada é sempre a mais recente, e o número precisa ser o mesmo de `A.VERSION` em `core.js`.


### Como publicar uma atualização (passo a passo)
1. Na pasta do projeto rode: `node lancar-versao.js --titulo "Título curto" --resumo "Uma frase simples" --novidade "O que mudou" --melhoria "Algo melhorado"` (a versão sobe sozinha; use `--pequena` para correções pequenas).
2. Envie os arquivos para o GitHub (commit + push, ou arraste a pasta pelo site do GitHub).
3. A Vercel, ligada ao repositório, publica sozinha em ~1 minuto. Não precisa fazer mais nada nela.
4. Quem estiver com o sistema aberto vê o aviso com o título e **Atualizar agora** ou **Depois** (a pessoa decide na hora). Quem escolher "Depois" é avisada de novo mais tarde.
5. Se mudou o banco, rode também o `atualizar-banco.sql` no Supabase.

### Uso sem internet
O sistema guarda uma cópia dos dados no aparelho depois do primeiro login. Sem internet ele abre direto, mostra as tarefas e guarda o que for criado/editado (tarefas e comentários); o que precisa de internet (equipes, pessoas, configurações) avisa com mensagem simples. Ao sair da conta a cópia local é apagada.
