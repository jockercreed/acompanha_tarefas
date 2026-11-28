-- =====================================================================
--  ACOMPANHA — banco de dados para o Supabase
--  Como usar: Supabase → SQL Editor → New query → cole TUDO isto → Run.
--  Pode rodar uma vez só. Cada empresa (workspace) enxerga apenas os próprios dados.
-- =====================================================================

-- ---------- Tabelas ----------
create table public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  logo        text not null default '',
  seeded      boolean not null default false,
  pause_reasons jsonb,                       -- motivos de pausa definidos pelo gestor (vazio = padrão)
  created_at  timestamptz not null default now()
);

-- Uma linha por pessoa que tem login (vinculada ao usuário do Supabase Auth)
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  wid         uuid not null references public.workspaces(id) on delete cascade,
  role        text not null default 'tecnico' check (role in ('gestor', 'tecnico')),
  name        text not null default '',
  email       text not null default '',
  prefs       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index profiles_wid_idx on public.profiles (wid);

-- Convites: o gestor cadastra o e-mail; a pessoa cria a conta com esse e-mail e entra na empresa
create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  wid         uuid not null references public.workspaces(id) on delete cascade,
  email       text not null,
  name        text not null default '',
  role        text not null default 'tecnico' check (role in ('gestor', 'tecnico')),
  created_at  timestamptz not null default now(),
  unique (wid, email)
);
create unique index invites_email_idx on public.invites (lower(email), wid);

-- Dados do app (cada linha guarda o objeto em "data")
create table public.tasks  (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));
create table public.fields (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));
create table public.teams  (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));
create table public.people (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));

-- ---------- Funções auxiliares ----------
create or replace function public.current_wid() returns uuid
language sql stable security definer set search_path = public as $$
  select wid from public.profiles where id = auth.uid()
$$;

create or replace function public.is_gestor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'gestor')
$$;

-- Chamada no primeiro acesso: vincula a pessoa a uma empresa.
--  1) se existe convite para o e-mail dela, entra nessa empresa;
--  2) senão, se ela informou o nome da empresa ao criar a conta, cria a empresa e vira gestor;
--  3) senão, devolve vazio (sem acesso).
create or replace function public.ensure_profile() returns public.profiles
language plpgsql security definer set search_path = public, auth as $$
declare
  p public.profiles; u auth.users; inv public.invites; w uuid; nm text; co text;
begin
  if auth.uid() is null then return null; end if;
  select * into p from public.profiles where id = auth.uid();
  if found then return p; end if;

  select * into u from auth.users where id = auth.uid();
  if not found then return null; end if;
  nm := coalesce(nullif(trim(u.raw_user_meta_data ->> 'name'), ''), split_part(u.email, '@', 1));

  select * into inv from public.invites where lower(email) = lower(u.email) order by created_at limit 1;
  if found then
    insert into public.profiles (id, wid, role, name, email)
    values (u.id, inv.wid, inv.role, coalesce(nullif(inv.name, ''), nm), u.email) returning * into p;
    delete from public.invites where id = inv.id;
    return p;
  end if;

  co := nullif(trim(u.raw_user_meta_data ->> 'company'), '');
  if co is null then return null; end if;
  insert into public.workspaces (name) values (co) returning id into w;
  insert into public.profiles (id, wid, role, name, email) values (u.id, w, 'gestor', nm, u.email) returning * into p;
  return p;
end $$;

-- Só o gestor muda o perfil (gestor/técnico) de alguém da própria empresa
create or replace function public.set_member_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_gestor() then raise exception 'Sem permissão'; end if;
  if new_role not in ('gestor', 'tecnico') then raise exception 'Perfil inválido'; end if;
  update public.profiles set role = new_role where id = target and wid = public.current_wid() and id <> auth.uid();
end $$;

-- ---------- Segurança (RLS) ----------
alter table public.workspaces enable row level security;
alter table public.profiles   enable row level security;
alter table public.invites    enable row level security;
alter table public.tasks      enable row level security;
alter table public.fields     enable row level security;
alter table public.teams      enable row level security;
alter table public.people     enable row level security;

-- Empresa: todos da empresa leem; só o gestor altera (nome, logo)
create policy ws_select on public.workspaces for select using (id = public.current_wid());
create policy ws_update on public.workspaces for update using (id = public.current_wid() and public.is_gestor()) with check (id = public.current_wid());

-- Perfis: todos da empresa se enxergam; cada um altera só as próprias preferências; gestor remove
create policy pr_select on public.profiles for select using (wid = public.current_wid());
create policy pr_update_self on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy pr_delete on public.profiles for delete using (wid = public.current_wid() and public.is_gestor() and id <> auth.uid());
revoke update on public.profiles from anon, authenticated;
grant update (prefs) on public.profiles to authenticated;   -- ninguém muda o próprio perfil/empresa

-- Convites: só o gestor
create policy inv_all on public.invites for all
  using (wid = public.current_wid() and public.is_gestor())
  with check (wid = public.current_wid() and public.is_gestor());

-- Campos, equipes e pessoas: todos leem; só o gestor altera
do $$
declare t text;
begin
  foreach t in array array['fields', 'teams', 'people'] loop
    execute format('create policy %I on public.%I for select using (wid = public.current_wid())', t || '_sel', t);
    execute format('create policy %I on public.%I for all using (wid = public.current_wid() and public.is_gestor()) with check (wid = public.current_wid() and public.is_gestor())', t || '_adm', t);
  end loop;
end $$;

-- Tarefas: o gestor vê tudo. O funcionário (role 'tecnico') vê só as tarefas que criou, as que são dele
-- e as de uma equipe da qual ele é membro quando ainda não têm responsável definido.
create policy tasks_sel on public.tasks for select using (
  wid = public.current_wid() and (
    public.is_gestor()
    or data ->> 'createdBy' = auth.uid()::text
    or data ->> 'assignedTo' = auth.uid()::text
    or (coalesce(data ->> 'assignedTo', '') = '' and exists (
          select 1 from public.teams tm
          where tm.wid = tasks.wid and tm.id = tasks.data ->> 'teamId' and (tm.data -> 'memberIds') ? auth.uid()::text))
  ));
create policy tasks_ins on public.tasks for insert
  with check (wid = public.current_wid() and (public.is_gestor() or data ->> 'createdBy' = auth.uid()::text));
create policy tasks_upd on public.tasks for update
  using      (wid = public.current_wid() and (public.is_gestor() or data ->> 'createdBy' = auth.uid()::text or data ->> 'assignedTo' = auth.uid()::text))
  with check (wid = public.current_wid() and (public.is_gestor() or data ->> 'createdBy' = auth.uid()::text or data ->> 'assignedTo' = auth.uid()::text));
create policy tasks_del on public.tasks for delete
  using (wid = public.current_wid() and (public.is_gestor() or data ->> 'createdBy' = auth.uid()::text or data ->> 'assignedTo' = auth.uid()::text));

-- ---------- Permissões das funções ----------
revoke all on function public.ensure_profile() from public, anon;
revoke all on function public.set_member_role(uuid, text) from public, anon;
grant execute on function public.ensure_profile() to authenticated;
grant execute on function public.set_member_role(uuid, text) to authenticated;

-- ---------- Tempo real (as telas atualizam sozinhas) ----------
alter table public.tasks      replica identity full;
alter table public.fields     replica identity full;
alter table public.teams      replica identity full;
alter table public.people     replica identity full;
alter table public.profiles   replica identity full;
alter table public.workspaces replica identity full;
alter table public.invites    replica identity full;
alter publication supabase_realtime add table public.tasks, public.fields, public.teams, public.people, public.profiles, public.workspaces, public.invites;
