-- =====================================================================
--  ACOMPANHA — banco de dados para o Supabase  (INSTALAÇÃO NOVA)
--  Como usar: Supabase → SQL Editor → New query → cole TUDO isto → Run.
--  Rode uma vez só, em um projeto vazio. Cada empresa (workspace) enxerga apenas os próprios dados.
--  (Já tem uma versão instalada? Use o arquivo atualizar-banco.sql em vez deste.)
-- =====================================================================

-- ---------- Tabelas ----------
create table public.workspaces (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  logo          text not null default '',
  seeded        boolean not null default false,
  pause_reasons jsonb,                       -- motivos de pausa definidos pelo gestor (vazio = lista padrão)
  rules         jsonb,                       -- regras da empresa (aprovação, aceite, permissões do funcionário)
  created_at    timestamptz not null default now()
);

-- Uma linha por pessoa que tem login (vinculada ao usuário do Supabase Auth)
-- role: 'gestor' (tudo) | 'supervisor' (chefe de departamento) | 'tecnico' (= "Funcionário" na tela)
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  wid         uuid not null references public.workspaces(id) on delete cascade,
  role        text not null default 'tecnico' check (role in ('gestor', 'supervisor', 'tecnico')),
  dept        text,                          -- id do departamento (tabela departments)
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
  role        text not null default 'tecnico' check (role in ('gestor', 'supervisor', 'tecnico')),
  dept        text,
  tmp         text not null default '',
  created_at  timestamptz not null default now(),
  unique (wid, email)
);
create unique index invites_email_idx on public.invites (lower(email), wid);

-- Dados do app (cada linha guarda o objeto em "data")
create table public.tasks       (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));
create table public.fields      (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));
create table public.teams       (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));
create table public.people      (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));
create table public.departments (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));
create table public.recurring (wid uuid not null references public.workspaces(id) on delete cascade, id text not null, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (wid, id));

-- Comentários das tarefas
create table public.comments (
  wid uuid not null references public.workspaces(id) on delete cascade, id text not null,
  data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(),
  task_id text generated always as (data ->> 'taskId') stored,
  primary key (wid, id)
);
create index comments_task_idx on public.comments (wid, task_id);

-- Fotos anexadas às tarefas (já reduzidas no navegador: miniatura + imagem)
create table public.attachments (
  wid uuid not null references public.workspaces(id) on delete cascade, id text not null,
  task_id text not null, name text not null default '', thumb text not null default '', full_img text not null default '',
  by_uid uuid, by_name text not null default '', created_at timestamptz not null default now(),
  primary key (wid, id)
);
create index attachments_task_idx on public.attachments (wid, task_id);

-- Senha de exclusão (ninguém lê esta tabela direto; só pelas funções abaixo)
create table public.del_secret (
  wid uuid primary key references public.workspaces(id) on delete cascade,
  pass text not null default '', viewers uuid[] not null default '{}', updated_at timestamptz not null default now()
);
alter table public.del_secret enable row level security;
revoke all on public.del_secret from anon, authenticated;

-- ---------- Funções auxiliares ----------
create or replace function public.current_wid() returns uuid
language sql stable security definer set search_path = public as $$
  select wid from public.profiles where id = auth.uid()
$$;
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.my_dept() returns text
language sql stable security definer set search_path = public as $$
  select nullif(dept, '') from public.profiles where id = auth.uid()
$$;
create or replace function public.is_gestor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'gestor', false)
$$;
create or replace function public.is_supervisor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'supervisor', false)
$$;
-- Regras da empresa (liga/desliga): rules->>'chave', com valor padrão quando ainda não definido
create or replace function public.ws_flag(k text, dflt boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (rules ->> k)::boolean from public.workspaces where id = public.current_wid()), dflt)
$$;

-- Quem pode ver uma tarefa:
--  gestor: todas · supervisor: as do departamento dele · funcionário: as que criou, as dele e as de uma
--  equipe dele que ainda não têm responsável
create or replace function public.task_visible(w uuid, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select w = public.current_wid() and (
    public.is_gestor()
    or d ->> 'createdBy' = auth.uid()::text
    or d ->> 'assignedTo' = auth.uid()::text
    or (public.is_supervisor() and public.my_dept() is not null and d ->> 'deptId' = public.my_dept())
    or (public.my_dept() is not null and d ->> 'deptId' = public.my_dept() and exists (
          select 1 from public.departments dp where dp.wid = w and dp.id = public.my_dept() and dp.data ->> 'share' = 'true'))
    or (coalesce(d ->> 'assignedTo', '') = '' and exists (
          select 1 from public.teams tm
          where tm.wid = w and tm.id = d ->> 'teamId' and (tm.data -> 'memberIds') ? auth.uid()::text))
  )
$$;
-- Quem administra uma tarefa (aprova, devolve, reabre, exclui, reatribui): gestor ou supervisor do departamento dela
create or replace function public.task_manager(w uuid, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select w = public.current_wid() and (
    public.is_gestor()
    or (public.is_supervisor() and public.my_dept() is not null and d ->> 'deptId' = public.my_dept())
  )
$$;

-- Chamada no primeiro acesso: vincula a pessoa a uma empresa.
--  1) se existe convite para o e-mail dela, entra nessa empresa (com o perfil e o departamento do convite);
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
    insert into public.profiles (id, wid, role, dept, name, email)
    values (u.id, inv.wid, inv.role, nullif(inv.dept, ''), coalesce(nullif(inv.name, ''), nm), u.email) returning * into p;
    perform set_config('app.del_ok', 'on', true);   -- consumir o convite não pede a senha de exclusão
    delete from public.invites where id = inv.id;
    perform set_config('app.del_ok', 'off', true);
    return p;
  end if;

  co := nullif(trim(u.raw_user_meta_data ->> 'company'), '');
  if co is null then return null; end if;
  insert into public.workspaces (name) values (co) returning id into w;
  insert into public.profiles (id, wid, role, name, email) values (u.id, w, 'gestor', nm, u.email) returning * into p;
  return p;
end $$;

-- Só o gestor muda o perfil e o departamento de alguém da própria empresa
create or replace function public.set_member(target uuid, new_role text, new_dept text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_gestor() then raise exception 'Sem permissão'; end if;
  if new_role not in ('gestor', 'supervisor', 'tecnico') then raise exception 'Perfil inválido'; end if;
  update public.profiles set role = new_role, dept = nullif(new_dept, '') where id = target and wid = public.current_wid() and id <> auth.uid();
end $$;
create or replace function public.set_member_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_gestor() then raise exception 'Sem permissão'; end if;
  if new_role not in ('gestor', 'supervisor', 'tecnico') then raise exception 'Perfil inválido'; end if;
  update public.profiles set role = new_role where id = target and wid = public.current_wid() and id <> auth.uid();
end $$;

-- ---------- Segurança (RLS) ----------
alter table public.workspaces  enable row level security;
alter table public.profiles    enable row level security;
alter table public.invites     enable row level security;
alter table public.tasks       enable row level security;
alter table public.fields      enable row level security;
alter table public.teams       enable row level security;
alter table public.people      enable row level security;
alter table public.departments enable row level security;
alter table public.comments    enable row level security;
alter table public.recurring   enable row level security;
alter table public.attachments enable row level security;

-- Empresa: todos da empresa leem; só o gestor altera (nome, logo, regras)
drop policy if exists ws_select on public.workspaces;
drop policy if exists ws_update on public.workspaces;
create policy ws_select on public.workspaces for select using (id = public.current_wid());
create policy ws_update on public.workspaces for update using (id = public.current_wid() and public.is_gestor()) with check (id = public.current_wid());

-- Perfis: todos da empresa se enxergam; cada um altera só as próprias preferências; gestor remove
drop policy if exists pr_select on public.profiles;
drop policy if exists pr_update_self on public.profiles;
drop policy if exists pr_delete on public.profiles;
create policy pr_select on public.profiles for select using (wid = public.current_wid());
create policy pr_update_self on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy pr_delete on public.profiles for delete using (wid = public.current_wid() and public.is_gestor() and id <> auth.uid());
revoke update on public.profiles from anon, authenticated;
grant update (prefs) on public.profiles to authenticated;   -- ninguém muda o próprio perfil/departamento/empresa

-- Convites: só o gestor
drop policy if exists inv_all on public.invites;
create policy inv_all on public.invites for all
  using (wid = public.current_wid() and public.is_gestor())
  with check (wid = public.current_wid() and public.is_gestor());

-- Campos, equipes, pessoas e departamentos: todos leem; só o gestor altera
do $$
declare t text;
begin
  foreach t in array array['fields', 'teams', 'people', 'departments'] loop
    execute format('drop policy if exists %I on public.%I', t || '_sel', t);
    execute format('drop policy if exists %I on public.%I', t || '_adm', t);
    execute format('create policy %I on public.%I for select using (wid = public.current_wid())', t || '_sel', t);
    execute format('create policy %I on public.%I for all using (wid = public.current_wid() and public.is_gestor()) with check (wid = public.current_wid() and public.is_gestor())', t || '_adm', t);
  end loop;
end $$;

-- Rotinas (tarefas recorrentes): gestor e supervisor
drop policy if exists rec_all on public.recurring;
create policy rec_all on public.recurring for all
  using (wid = public.current_wid() and (public.is_gestor() or public.is_supervisor()))
  with check (wid = public.current_wid() and (public.is_gestor() or public.is_supervisor()));

-- Tarefas
drop policy if exists tasks_sel on public.tasks;
drop policy if exists tasks_ins on public.tasks;
drop policy if exists tasks_upd on public.tasks;
drop policy if exists tasks_del on public.tasks;
create policy tasks_sel on public.tasks for select using (public.task_visible(wid, data));
create policy tasks_ins on public.tasks for insert
  with check (wid = public.current_wid() and (public.is_gestor()
    or (data ->> 'createdBy' = auth.uid()::text and (public.is_supervisor() or public.ws_flag('empCreate', true)))));
create policy tasks_upd on public.tasks for update
  using      (wid = public.current_wid() and (public.task_manager(wid, data) or data ->> 'createdBy' = auth.uid()::text or data ->> 'assignedTo' = auth.uid()::text))
  with check (wid = public.current_wid() and (public.task_manager(wid, data) or data ->> 'createdBy' = auth.uid()::text or data ->> 'assignedTo' = auth.uid()::text));
create policy tasks_del on public.tasks for delete
  using (wid = public.current_wid() and (public.task_manager(wid, data)
    or (data ->> 'createdBy' = auth.uid()::text and public.ws_flag('empDelete', false))));

-- Trava no banco (não só na tela): o funcionário não conclui sozinho quando a empresa exige conferência,
-- e só gestor/supervisor reabre uma tarefa concluída ou em conferência.
create or replace function public.tasks_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare os text; ns text;
begin
  if auth.uid() is null then return new; end if;
  if public.task_manager(old.wid, old.data) then return new; end if;
  -- quem não é gestor/supervisor não reescreve autoria, trava nem responsável de outra pessoa
  if new.data ->> 'createdBy' is distinct from old.data ->> 'createdBy' then
    raise exception 'Não é permitido mudar quem criou a tarefa.';
  end if;
  if coalesce(new.data ->> 'lockEmp', 'false') is distinct from coalesce(old.data ->> 'lockEmp', 'false') then
    raise exception 'Só gestor ou supervisor muda a trava de edição.';
  end if;
  if coalesce(new.data ->> 'assignedTo', '') is distinct from coalesce(old.data ->> 'assignedTo', '')
     and coalesce(new.data ->> 'assignedTo', '') <> auth.uid()::text then
    raise exception 'Você só pode assumir a tarefa para você mesmo.';
  end if;
  if (not public.ws_flag('empEdit', true) or coalesce(old.data ->> 'lockEmp', 'false') = 'true') and exists (
       select 1 from unnest(array['title','why','how','teamId','deptId','date','dateEnd','pStart','pEnd','cf']) k
        where (new.data -> k) is distinct from (old.data -> k)) then
    raise exception 'A edição desta tarefa está bloqueada para funcionários.';
  end if;
  os := old.data ->> 'status'; ns := new.data ->> 'status';
  if ns = 'done' and os is distinct from 'done' and public.ws_flag('requireApproval', true) then
    raise exception 'A conclusão precisa ser aprovada por um supervisor ou gestor.';
  end if;
  if os in ('done', 'review') and ns not in ('done', 'review') then
    raise exception 'Só supervisor ou gestor pode reabrir ou devolver uma tarefa.';
  end if;
  return new;
end $$;
drop trigger if exists tasks_guard_trg on public.tasks;
create trigger tasks_guard_trg before update on public.tasks for each row execute function public.tasks_guard();

-- Comentários e fotos: quem enxerga a tarefa enxerga e pode comentar/anexar
drop policy if exists comments_sel on public.comments;
drop policy if exists comments_ins on public.comments;
drop policy if exists comments_del on public.comments;
create policy comments_sel on public.comments for select using (wid = public.current_wid() and exists (select 1 from public.tasks t where t.wid = comments.wid and t.id = comments.task_id));
create policy comments_ins on public.comments for insert with check (wid = public.current_wid() and data ->> 'uid' = auth.uid()::text
  and exists (select 1 from public.tasks t where t.wid = comments.wid and t.id = comments.data ->> 'taskId'));
create policy comments_del on public.comments for delete using (wid = public.current_wid() and (public.is_gestor() or data ->> 'uid' = auth.uid()::text));

drop policy if exists att_sel on public.attachments;
drop policy if exists att_ins on public.attachments;
drop policy if exists att_del on public.attachments;
create policy att_sel on public.attachments for select using (wid = public.current_wid() and exists (select 1 from public.tasks t where t.wid = attachments.wid and t.id = attachments.task_id));
create policy att_ins on public.attachments for insert with check (wid = public.current_wid() and by_uid = auth.uid()
  and exists (select 1 from public.tasks t where t.wid = attachments.wid and t.id = attachments.task_id));
create policy att_del on public.attachments for delete using (wid = public.current_wid() and (public.is_gestor() or by_uid = auth.uid()));

-- ---------- Permissões das funções ----------
revoke all on function public.ensure_profile() from public, anon;
revoke all on function public.set_member(uuid, text, text) from public, anon;
revoke all on function public.set_member_role(uuid, text) from public, anon;
grant execute on function public.ensure_profile() to authenticated;
grant execute on function public.set_member(uuid, text, text) to authenticated;
grant execute on function public.set_member_role(uuid, text) to authenticated;

-- ---------- Tempo real (as telas atualizam sozinhas) ----------
alter table public.tasks       replica identity full;
alter table public.fields      replica identity full;
alter table public.teams       replica identity full;
alter table public.people      replica identity full;
alter table public.departments replica identity full;
alter table public.comments    replica identity full;
alter table public.recurring   replica identity full;
alter table public.profiles    replica identity full;
alter table public.workspaces  replica identity full;
alter table public.invites     replica identity full;
do $$
declare t text;
begin
  foreach t in array array['tasks', 'fields', 'teams', 'people', 'departments', 'comments', 'recurring', 'profiles', 'workspaces', 'invites'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;


-- =====================================================================
--  Senha de exclusão: toda exclusão passa por funções que conferem a senha (quando o gestor definiu uma)
-- =====================================================================
create or replace function public.del_info() returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.del_secret; v boolean;
begin
  select * into s from public.del_secret where wid = public.current_wid();
  v := public.is_gestor() or (s.wid is not null and auth.uid() = any (s.viewers));
  return jsonb_build_object('has', coalesce(s.pass, '') <> '', 'canView', coalesce(v, false),
    'pass', case when v then coalesce(s.pass, '') else null end,
    'viewers', case when public.is_gestor() then to_jsonb(coalesce(s.viewers, '{}'::uuid[])) else null end);
end $$;

create or replace function public.set_del_pass(new_pass text, new_viewers text) returns void
language plpgsql security definer set search_path = public as $$
declare vs uuid[];
begin
  if not public.is_gestor() then raise exception 'Só o gestor define a senha de exclusão.'; end if;
  new_pass := coalesce(new_pass, '');
  if new_pass <> '' and length(new_pass) < 4 then raise exception 'A senha precisa ter ao menos 4 caracteres.'; end if;
  vs := array(select p.id from public.profiles p where p.wid = public.current_wid() and p.role <> 'gestor'
              and p.id::text = any (string_to_array(coalesce(new_viewers, ''), ',')));
  insert into public.del_secret (wid, pass, viewers) values (public.current_wid(), new_pass, vs)
    on conflict (wid) do update set pass = excluded.pass, viewers = excluded.viewers, updated_at = now();
  update public.workspaces set rules = coalesce(rules, '{}'::jsonb) || jsonb_build_object('delLock', new_pass <> '') where id = public.current_wid();
end $$;

create or replace function public.del_pass_ok(p text) returns boolean
language sql security definer set search_path = public stable as $$
  select not exists (select 1 from public.del_secret where wid = public.current_wid() and pass <> '')
      or exists (select 1 from public.del_secret where wid = public.current_wid() and pass = coalesce(p, ''));
$$;

create or replace function public.del_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null
     and exists (select 1 from public.del_secret s where s.wid = old.wid and s.pass <> '')
     and coalesce(current_setting('app.del_ok', true), '') <> 'on' then
    raise exception 'Esta exclusão precisa da senha de exclusão.';
  end if;
  return old;
end $$;

do $$
declare t text;
begin
  foreach t in array array['tasks', 'fields', 'teams', 'people', 'departments', 'recurring', 'comments', 'attachments', 'profiles', 'invites'] loop
    execute format('drop trigger if exists del_guard_%1$s on public.%1$I', t);
    execute format('create trigger del_guard_%1$s before delete on public.%1$I for each row execute function public.del_guard()', t);
  end loop;
end $$;

-- Funções de exclusão (rodam com as permissões de quem chamou, então as regras de acesso continuam valendo)
drop function if exists public.del_item(text, text, text);
create or replace function public.del_item(coll text, rid text, pass text, mode text default 'keep') returns void
language plpgsql set search_path = public as $$
declare n int;
begin
  if coll not in ('tasks', 'fields', 'teams', 'people', 'departments', 'recurring', 'comments', 'attachments') then raise exception 'Tabela inválida.'; end if;
  if not public.del_pass_ok(pass) then raise exception 'Senha de exclusão incorreta.'; end if;
  perform set_config('app.orphan_mode', case when mode = 'delete' then 'delete' else 'keep' end, true);
  perform set_config('app.del_ok', 'on', true);
  execute format('delete from public.%I where wid = public.current_wid() and id = $1', coll) using rid;
  get diagnostics n = row_count;
  perform set_config('app.del_ok', 'off', true);
  if n = 0 then raise exception 'Não foi possível excluir (sem permissão ou o item já não existe).'; end if;
end $$;

drop function if exists public.del_member(uuid, text);
create or replace function public.del_member(target uuid, pass text, mode text default 'keep') returns void
language plpgsql security definer set search_path = public, auth as $$
declare n int; me uuid := auth.uid(); w uuid := public.current_wid(); tr text; td text;
begin
  if me is null or w is null then raise exception 'Não foi possível remover (sem permissão).'; end if;
  if target = me then raise exception 'Você não pode remover a si mesmo.'; end if;
  if not public.del_pass_ok(pass) then raise exception 'Senha de exclusão incorreta.'; end if;
  select role, nullif(dept,'') into tr, td from public.profiles where id = target and wid = w;
  if tr is null then raise exception 'Não foi possível remover (sem permissão).'; end if;
  if not (public.is_gestor() or (public.is_supervisor() and public.my_dept() is not null and td = public.my_dept() and tr = 'tecnico')) then
    raise exception 'Não foi possível remover (sem permissão).';
  end if;
  perform set_config('app.orphan_mode', case when mode = 'delete' then 'delete' else 'keep' end, true);
  perform set_config('app.del_ok', 'on', true);
  delete from public.profiles where id = target and wid = w;
  get diagnostics n = row_count;
  perform set_config('app.del_ok', 'off', true);
  if n = 0 then raise exception 'Não foi possível remover (sem permissão).'; end if;
  -- apaga também o login (auth), para o e-mail poder ser cadastrado de novo com outra senha
  delete from auth.users where id = target;
end $$;

-- Libera um e-mail "órfão" (login sem perfil, de exclusões antigas) antes de convidar de novo
create or replace function public.release_email(p_email text) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null or not (public.is_gestor() or public.is_supervisor()) then return; end if;
  delete from auth.users u
   where lower(u.email) = lower(coalesce(p_email, ''))
     and not exists (select 1 from public.profiles p where p.id = u.id);
end $$;
revoke all on function public.release_email(text) from public, anon;
grant execute on function public.release_email(text) to authenticated;

create or replace function public.del_invite(inv uuid, pass text) returns void
language plpgsql set search_path = public as $$
declare n int;
begin
  if not public.del_pass_ok(pass) then raise exception 'Senha de exclusão incorreta.'; end if;
  perform set_config('app.del_ok', 'on', true);
  delete from public.invites where id = inv and wid = public.current_wid();
  get diagnostics n = row_count;
  perform set_config('app.del_ok', 'off', true);
  if n = 0 then raise exception 'Não foi possível cancelar o convite (sem permissão).'; end if;
end $$;

-- =====================================================================
--  Supervisor gerencia a equipe do próprio departamento
-- =====================================================================
drop policy if exists teams_sup on public.teams;
drop policy if exists people_sup on public.people;
create policy teams_sup on public.teams for all
  using (wid = public.current_wid() and public.is_supervisor() and public.my_dept() is not null and data ->> 'deptId' = public.my_dept())
  with check (wid = public.current_wid() and public.is_supervisor() and public.my_dept() is not null and data ->> 'deptId' = public.my_dept());
create policy people_sup on public.people for all
  using (wid = public.current_wid() and public.is_supervisor() and public.my_dept() is not null and data ->> 'deptId' = public.my_dept())
  with check (wid = public.current_wid() and public.is_supervisor() and public.my_dept() is not null and data ->> 'deptId' = public.my_dept());

drop policy if exists inv_sup on public.invites;
create policy inv_sup on public.invites for all
  using (wid = public.current_wid() and public.is_supervisor() and public.my_dept() is not null and dept = public.my_dept() and role = 'tecnico')
  with check (wid = public.current_wid() and public.is_supervisor() and public.my_dept() is not null and dept = public.my_dept() and role = 'tecnico');

drop policy if exists pr_delete_sup on public.profiles;
create policy pr_delete_sup on public.profiles for delete
  using (wid = public.current_wid() and public.is_supervisor() and public.my_dept() is not null and dept = public.my_dept() and role = 'tecnico' and id <> auth.uid());


-- Primeiro acesso com senha gerada pelo gestor: devolve o nome do convite quando e-mail + senha conferem
create or replace function public.invite_login(em text, pw text) returns text
language sql security definer set search_path = public as $$
  select name from public.invites where lower(email) = lower(em) and tmp <> '' and tmp = pw limit 1;
$$;
revoke all on function public.invite_login(text, text) from public;
grant execute on function public.invite_login(text, text) to anon, authenticated;

-- ===== Notificações push (assinaturas dos aparelhos) =====
create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  wid uuid not null references public.workspaces(id) on delete cascade,
  uid uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique, p256dh text not null, auth text not null,
  tz int not null default 180, created_at timestamptz not null default now()
);
create index if not exists push_subs_wid_uid on public.push_subs (wid, uid);
alter table public.push_subs enable row level security;
drop policy if exists push_own on public.push_subs;
create policy push_own on public.push_subs for all to authenticated
  using (uid = auth.uid()) with check (uid = auth.uid() and wid = public.current_wid());
revoke all on public.push_subs from anon;
grant select, insert, update, delete on public.push_subs to authenticated;

-- controle para não repetir aviso de prazo (só a função do servidor usa)
create table if not exists public.push_log (
  wid uuid not null, key text not null, at timestamptz not null default now(), primary key (wid, key)
);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;

-- ===== Avisos por tarefa (sino): cada pessoa só enxerga os próprios =====
create table if not exists public.notifs (
  wid uuid not null references public.workspaces(id) on delete cascade,
  id text not null,
  uid uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (wid, id)
);
create index if not exists notifs_uid_idx on public.notifs (wid, uid, created_at desc);
alter table public.notifs enable row level security;
alter table public.notifs replica identity full;
drop policy if exists notifs_sel on public.notifs;
drop policy if exists notifs_ins on public.notifs;
drop policy if exists notifs_upd on public.notifs;
drop policy if exists notifs_del on public.notifs;
create policy notifs_sel on public.notifs for select to authenticated using (uid = auth.uid());
create policy notifs_ins on public.notifs for insert to authenticated with check (wid = public.current_wid()
  and exists (select 1 from public.profiles p where p.wid = notifs.wid and p.id = notifs.uid));
create policy notifs_upd on public.notifs for update to authenticated using (uid = auth.uid()) with check (uid = auth.uid());
create policy notifs_del on public.notifs for delete to authenticated using (uid = auth.uid());
revoke all on public.notifs from anon;
grant select, insert, update, delete on public.notifs to authenticated;
do $$ begin alter publication supabase_realtime add table public.notifs; exception when duplicate_object then null; end $$;

-- ===== Integridade: ninguém fica "fantasma" nos dados =====
-- Quando um usuário/pessoa some, o que fazer com as tarefas dele:
--   'keep'   → tarefas ficam sem responsável, com o nome marcado "(excluído)"
--   'delete' → tarefas (e seus comentários/fotos) também são apagadas
create or replace function public.owner_gone(w uuid, oid text) returns void
language plpgsql security definer set search_path = public as $$
declare mode text := coalesce(nullif(current_setting('app.orphan_mode', true), ''), 'keep'); prev text := coalesce(current_setting('app.del_ok', true), '');
begin
  perform set_config('app.del_ok', 'on', true);
  if mode = 'delete' then
    delete from public.tasks where wid = w and data ->> 'assignedTo' = oid;
  else
    update public.tasks set data = (data - 'assignedTo') || jsonb_build_object('assignedName',
        case when coalesce(data ->> 'assignedName', '') = '' then 'Ex-funcionário'
             when data ->> 'assignedName' like '%(excluído)' then data ->> 'assignedName'
             else (data ->> 'assignedName') || ' (excluído)' end)
     where wid = w and data ->> 'assignedTo' = oid;
  end if;
  update public.teams set data = jsonb_set(data, '{memberIds}', coalesce((select jsonb_agg(x) from jsonb_array_elements(data -> 'memberIds') x where x #>> '{}' <> oid), '[]'::jsonb))
   where wid = w and jsonb_typeof(data -> 'memberIds') = 'array' and (data -> 'memberIds') ? oid;
  update public.recurring set data = data - 'assignedTo' where wid = w and data ->> 'assignedTo' = oid;
  perform set_config('app.del_ok', prev, true);
end $$;

create or replace function public.trg_owner_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.owner_gone(old.wid, old.id::text); return old; end $$;
drop trigger if exists owner_gone_profiles on public.profiles;
create trigger owner_gone_profiles after delete on public.profiles for each row execute function public.trg_owner_gone();
drop trigger if exists owner_gone_people on public.people;
create trigger owner_gone_people after delete on public.people for each row execute function public.trg_owner_gone();

-- Apagou a tarefa → apaga junto comentários e fotos dela (nada fica solto)
create or replace function public.trg_task_gone() returns trigger
language plpgsql security definer set search_path = public as $$
declare prev text := coalesce(current_setting('app.del_ok', true), '');
begin
  perform set_config('app.del_ok', 'on', true);
  delete from public.comments where wid = old.wid and task_id = old.id;
  delete from public.attachments where wid = old.wid and task_id = old.id;
  delete from public.notifs where wid = old.wid and data ->> 'taskId' = old.id;
  perform set_config('app.del_ok', prev, true);
  return old;
end $$;
drop trigger if exists task_gone on public.tasks;
create trigger task_gone after delete on public.tasks for each row execute function public.trg_task_gone();

-- Tarefas cujo responsável não existe mais (sobras de exclusões antigas)
create or replace function public.orphan_tasks(w uuid) returns setof text
language sql stable security definer set search_path = public as $$
  select t.id from public.tasks t
   where t.wid = w and (
     (coalesce(t.data ->> 'assignedTo', '') <> ''
       and not exists (select 1 from public.profiles p where p.wid = w and p.id::text = t.data ->> 'assignedTo')
       and not exists (select 1 from public.people pe where pe.wid = w and pe.id = t.data ->> 'assignedTo'))
     or (coalesce(t.data ->> 'assignedTo', '') = ''
       and (coalesce(t.data ->> 'assignedName', '') like '%(excluído)' or t.data ->> 'assignedName' = 'Ex-funcionário')))
$$;

create or replace function public.orphans_info() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare w uuid := public.current_wid();
begin
  if not public.is_gestor() then return jsonb_build_object('allowed', false); end if;
  return jsonb_build_object('allowed', true,
    'tasks', (select count(*) from public.orphan_tasks(w)),
    'names', coalesce((select jsonb_agg(distinct coalesce(nullif(t.data ->> 'assignedName', ''), '(sem nome)')) from public.tasks t where t.wid = w and t.id in (select public.orphan_tasks(w))), '[]'::jsonb),
    'comments', (select count(*) from public.comments c where c.wid = w and not exists (select 1 from public.tasks t where t.wid = w and t.id = c.task_id)),
    'photos', (select count(*) from public.attachments a where a.wid = w and not exists (select 1 from public.tasks t where t.wid = w and t.id = a.task_id)),
    'teamRefs', (select count(*) from public.teams tm, jsonb_array_elements_text(case when jsonb_typeof(tm.data -> 'memberIds') = 'array' then tm.data -> 'memberIds' else '[]'::jsonb end) m
                 where tm.wid = w and not exists (select 1 from public.profiles p where p.wid = w and p.id::text = m) and not exists (select 1 from public.people pe where pe.wid = w and pe.id = m)));
end $$;

create or replace function public.orphans_fix(mode text, pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w uuid := public.current_wid(); n int := 0; r record; c int; ph int;
begin
  if not public.is_gestor() then raise exception 'Só o gestor pode fazer a limpeza.'; end if;
  if not public.del_pass_ok(pass) then raise exception 'Senha de exclusão incorreta.'; end if;
  perform set_config('app.del_ok', 'on', true);
  perform set_config('app.orphan_mode', case when mode = 'delete' then 'delete' else 'keep' end, true);
  if mode = 'delete' then
    select count(*) into c from public.tasks t where t.wid = w and coalesce(t.data ->> 'assignedTo', '') = '' and t.id in (select public.orphan_tasks(w));
    n := n + c;
    delete from public.tasks t where t.wid = w and coalesce(t.data ->> 'assignedTo', '') = '' and t.id in (select public.orphan_tasks(w));
  end if;
  for r in select distinct t.data ->> 'assignedTo' as oid from public.tasks t where t.wid = w and coalesce(t.data ->> 'assignedTo', '') <> '' and t.id in (select public.orphan_tasks(w)) loop
    select count(*) into c from public.tasks where wid = w and data ->> 'assignedTo' = r.oid; n := n + c;
    perform public.owner_gone(w, r.oid);
  end loop;
  -- ids de membros que já não existem dentro das equipes
  for r in select distinct m as oid from public.teams tm, jsonb_array_elements_text(case when jsonb_typeof(tm.data -> 'memberIds') = 'array' then tm.data -> 'memberIds' else '[]'::jsonb end) m
            where tm.wid = w and not exists (select 1 from public.profiles p where p.wid = w and p.id::text = m) and not exists (select 1 from public.people pe where pe.wid = w and pe.id = m) loop
    update public.teams set data = jsonb_set(data, '{memberIds}', coalesce((select jsonb_agg(x) from jsonb_array_elements(data -> 'memberIds') x where x #>> '{}' <> r.oid), '[]'::jsonb))
     where wid = w and jsonb_typeof(data -> 'memberIds') = 'array' and (data -> 'memberIds') ? r.oid;
  end loop;
  delete from public.comments cm where cm.wid = w and not exists (select 1 from public.tasks t where t.wid = w and t.id = cm.task_id);
  delete from public.attachments a where a.wid = w and not exists (select 1 from public.tasks t where t.wid = w and t.id = a.task_id);
  perform set_config('app.del_ok', 'off', true);
  return jsonb_build_object('tasks', n);
end $$;

-- ===== Anexos de qualquer tipo (PDF, Excel, Word...) além de fotos =====
alter table public.attachments add column if not exists mime text not null default '';
alter table public.attachments add column if not exists size int not null default 0;
