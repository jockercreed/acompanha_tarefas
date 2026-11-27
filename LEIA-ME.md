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
- **Técnico**: vê tudo da empresa, cria tarefas e mexe nas que criou ou nas que são dele.
  **Gestor**: tudo, incluindo campos, equipes, pessoas e usuários.
- **Equipes e pessoas sem login**: aba *Equipes*. Dá para escolher quem está fazendo a tarefa mesmo
  que a pessoa não tenha acesso ao sistema.
- **Campos personalizados**: aba *Campos* (Tipo de serviço, Prioridade… crie os seus).

## Limites que vale saber

- Avisos do navegador e o sino só funcionam com o app aberto (não é notificação push em segundo plano).
- Remover um usuário tira o acesso aos dados da empresa; a conta de login dele continua existindo no Supabase
  (dá para apagar em Authentication → Users).
- Apagar um campo esconde os valores antigos dele nas tarefas.
- O cliente do Supabase é carregado do CDN jsDelivr (versão fixa 2.45.4). Para funcionar 100% offline/sem CDN,
  baixe esse arquivo para a pasta e ajuste o carregamento em `db.js`.
- O tempo real depende do Realtime do Supabase; se estiver indisponível, o app atualiza sozinho a cada 30 s.

## Arquivos

`index.html`, `styles.css`, `core.js`, `views.js`, `main.js`, `db.js` (acesso ao banco), `xlsx-lite.js` (Excel),
`supabase-config.js` (suas chaves), `supabase.sql` (banco), `sw.js` + `manifest.webmanifest` + `icons/` (PWA).
