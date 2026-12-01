-- Exclusão de conta (exigência do Google Play). Em vez de apagar as linhas, que
-- os agendamentos passados referenciam, a conta é anonimizada: some todo dado
-- pessoal e o histórico das barbearias continua consistente.
--
-- Rode esta migração ANTES de publicar o servidor que filtra por deleted_at.

alter table public.users add column if not exists deleted_at timestamptz;
alter table public.barbershops add column if not exists deleted_at timestamptz;
alter table public.professionals add column if not exists deleted_at timestamptz;

-- Tudo numa transação só: ou a conta sai inteira, ou nada muda.
create or replace function public.excluir_conta(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  ativos text[] := array['pendente', 'aguardando_cliente', 'agendado'];
begin
  if not exists (select 1 from users where id = p_user_id and deleted_at is null) then
    raise exception 'USER_NOT_FOUND';
  end if;

  -- Barbearias do dono saem da busca, com os horários futuros cancelados e a
  -- equipe desvinculada.
  update appointments set status = 'cancelado', updated_at = now()
   where barbershop_id in (select id from barbershops where owner_id = p_user_id)
     and date >= hoje and status = any (ativos);
  update professionals set deleted_at = now()
   where barbershop_id in (select id from barbershops where owner_id = p_user_id)
     and deleted_at is null;
  update barbershops set deleted_at = now()
   where owner_id = p_user_id and deleted_at is null;

  -- Como profissional: cancela os horários futuros, sai das equipes e as fotos
  -- do portfólio são apagadas.
  update appointments set status = 'cancelado', updated_at = now()
   where professional_id in (select id from professionals where user_id = p_user_id)
     and date >= hoje and status = any (ativos);
  delete from portfolio_fotos
   where professional_id in (select id from professionals where user_id = p_user_id);
  update professionals set deleted_at = now(), avatar_url = null, specialty = null
   where user_id = p_user_id;

  -- Como cliente: cancela os horários futuros.
  update appointments set status = 'cancelado', updated_at = now()
   where client_id = p_user_id and date >= hoje and status = any (ativos);

  delete from password_resets where user_id = p_user_id;

  -- Anonimiza: sem nome, contato, foto, senha nem vínculo Google. O e-mail vira
  -- um endereço inválido e único, liberando o original para uma conta nova.
  update users set
    name = 'Conta excluída',
    email = 'excluida-' || id || '@conta-excluida.invalid',
    phone = '',
    password_hash = null,
    google_id = null,
    avatar_url = null,
    deleted_at = now(),
    updated_at = now()
   where id = p_user_id;
end;
$$;

-- Só o servidor (service role) chama a função.
revoke all on function public.excluir_conta(uuid) from public, anon, authenticated;
