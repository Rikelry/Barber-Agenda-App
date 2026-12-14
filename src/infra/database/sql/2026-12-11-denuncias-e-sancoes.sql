-- Denúncia de barbearia (issue #47) e sanções do administrador: aviso, bloqueio e banimento.
--
-- Rode esta migração ANTES de publicar o servidor que grava denúncias e sanções.
--
-- Bloqueada e banida saem da busca, do Início e dos agendamentos, como a pendente. A diferença:
-- a bloqueada volta quando o admin reativa; a banida não pode mais ser editada pelo dono.

alter table public.barbershops drop constraint if exists barbershops_moderation_status_check;
alter table public.barbershops
  add constraint barbershops_moderation_status_check
    check (moderation_status in ('pendente', 'aprovada', 'rejeitada', 'bloqueada', 'banida'));

-- Último aviso dado à barbearia, mostrado ao dono na Gestão.
alter table public.barbershops add column if not exists last_warning_guideline text;
alter table public.barbershops add column if not exists last_warning_message text;
alter table public.barbershops add column if not exists last_warned_at timestamptz;

-- Denúncias feitas pelos clientes no detalhe da barbearia.
create table if not exists public.barbershop_reports (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  reporter_id uuid references public.users(id) on delete set null,
  reason text not null
    check (reason in ('conteudo_improprio', 'nome_ofensivo', 'discurso_odio', 'assedio', 'fraude', 'outro')),
  description text,
  status text not null default 'aberta' check (status in ('aberta', 'resolvida', 'descartada')),
  resolved_by uuid references public.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists barbershop_reports_abertas_idx
  on public.barbershop_reports (created_at)
  where status = 'aberta';

-- Histórico das sanções (quem aplicou, qual diretriz e a mensagem enviada ao dono).
create table if not exists public.barbershop_sanctions (
  id uuid primary key default gen_random_uuid(),
  barbershop_id uuid not null references public.barbershops(id) on delete cascade,
  admin_id uuid not null references public.users(id),
  action text not null check (action in ('aviso', 'bloqueio', 'banimento', 'reativacao')),
  guideline text
    check (guideline in ('conteudo_improprio', 'nome_ofensivo', 'discurso_odio', 'assedio', 'fraude', 'outro')),
  message text,
  created_at timestamptz not null default now()
);

create index if not exists barbershop_sanctions_barbershop_idx
  on public.barbershop_sanctions (barbershop_id, action);

-- O servidor usa a service role; ninguém acessa estas tabelas direto pelo app.
alter table public.barbershop_reports enable row level security;
alter table public.barbershop_sanctions enable row level security;
