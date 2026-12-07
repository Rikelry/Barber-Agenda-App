-- Moderação de barbearias (issue #30): toda barbearia nova nasce "pendente" e só aparece no app
-- (busca, Início, agendamentos) depois que um administrador aprova. As que já existem ficam
-- aprovadas.
--
-- Rode esta migração ANTES de publicar o servidor que filtra por moderation_status.

-- Coluna criada com padrão 'aprovada' para preencher as barbearias existentes; em seguida o
-- padrão vira 'pendente' para as novas.
alter table public.barbershops
  add column if not exists moderation_status text not null default 'aprovada'
    check (moderation_status in ('pendente', 'aprovada', 'rejeitada'));
alter table public.barbershops alter column moderation_status set default 'pendente';

alter table public.barbershops add column if not exists reviewed_at timestamptz;
alter table public.barbershops add column if not exists reviewed_by uuid references public.users(id);
alter table public.barbershops add column if not exists rejection_reason text;

create index if not exists barbershops_moderation_status_idx
  on public.barbershops (moderation_status)
  where deleted_at is null;

-- Quem modera: papel "admin", ligado à mão por SQL (não há tela para virar administrador).
alter table public.users add column if not exists is_admin boolean not null default false;

-- Para tornar alguém administrador (troque o e-mail):
-- update public.users set is_admin = true where email = 'barberagenda@gmail.com';
