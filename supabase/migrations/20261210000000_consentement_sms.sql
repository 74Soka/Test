-- =============================================================================
-- Accord pour recevoir les SMS (offres et panier de la semaine), demandé par
-- Brevo : une case à cocher, non cochée par défaut.
--
-- - Le client la coche en s'inscrivant (page « Bienvenue ») ou dans son espace
--   (Mon compte), où il peut aussi retirer son accord.
-- - L'équipe peut noter l'accord donné de vive voix (fiche client).
-- On garde la date et l'origine de chaque accord (inscription, espace client,
-- équipe) : c'est la preuve demandée en cas de contrôle.
-- =============================================================================

alter table public.clients
  add column consentement_sms boolean not null default false,
  add column consentement_sms_le timestamptz,
  add column consentement_sms_source text
    check (consentement_sms_source in ('inscription', 'espace_client', 'equipe'));

comment on column public.clients.consentement_sms is
  'Accord pour recevoir les SMS de Frais et Français (offres, panier de la semaine). STOP pour se désinscrire.';
comment on column public.clients.consentement_sms_le is 'Date de l''accord (vide sans accord).';
comment on column public.clients.consentement_sms_source is
  'Origine de l''accord : inscription, espace_client (Mon compte) ou equipe (donné de vive voix, noté par l''équipe).';

-- Date et origine suivent la case : posées quand elle est cochée, effacées quand elle est décochée.
-- Sans origine précisée, l'accord vient de l'équipe (fiche client).
create function prive.dater_consentement_sms()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.consentement_sms then
    if tg_op = 'INSERT' or not old.consentement_sms then
      new.consentement_sms_le := now();
      new.consentement_sms_source := coalesce(
        case when tg_op = 'UPDATE' and new.consentement_sms_source is distinct from old.consentement_sms_source
             then new.consentement_sms_source end,
        case when tg_op = 'INSERT' then new.consentement_sms_source end,
        'equipe');
    end if;
  else
    new.consentement_sms_le := null;
    new.consentement_sms_source := null;
  end if;
  return new;
end;
$$;

revoke execute on function prive.dater_consentement_sms() from public, anon, authenticated;

create trigger clients_dater_consentement_sms
  before insert or update of consentement_sms on public.clients
  for each row execute function prive.dater_consentement_sms();

-- Accord donné avant que le compte soit relié à une fiche (inscription en attente)
create table prive.consentements_sms_comptes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  accord boolean not null,
  source text not null check (source in ('inscription', 'espace_client')),
  le timestamptz not null default now()
);

alter table prive.consentements_sms_comptes enable row level security;
revoke all on table prive.consentements_sms_comptes from public, anon, authenticated;

-- Le client note son accord (ou le retire) pour lui-même
create function prive.noter_consentement_sms(p_accord boolean, p_source text default 'espace_client')
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_source text := case when p_source = 'inscription' then 'inscription' else 'espace_client' end;
  v_client uuid;
begin
  if v_uid is null then
    raise exception 'Connexion nécessaire.' using errcode = '42501';
  end if;

  insert into prive.consentements_sms_comptes (user_id, accord, source, le)
  values (v_uid, coalesce(p_accord, false), v_source, now())
  on conflict (user_id) do update set accord = excluded.accord, source = excluded.source, le = excluded.le;

  select client_id into v_client from public.comptes_clients where user_id = v_uid;
  if v_client is not null then
    update public.clients
    set consentement_sms = coalesce(p_accord, false),
        consentement_sms_source = case when coalesce(p_accord, false) then v_source end
    where id = v_client and consentement_sms is distinct from coalesce(p_accord, false);
  end if;
end;
$$;

create function public.noter_consentement_sms(p_accord boolean, p_source text default 'espace_client')
returns void language plpgsql volatile security invoker set search_path = ''
as $$ begin perform prive.noter_consentement_sms(p_accord, p_source); end; $$;

-- Compte relié à une fiche (inscription validée, ou relié tout seul) : l'accord passe sur la fiche
create function prive.consentement_sms_vers_fiche()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v prive.consentements_sms_comptes;
begin
  select * into v from prive.consentements_sms_comptes where user_id = new.user_id;
  if found and v.accord then
    update public.clients
    set consentement_sms = true, consentement_sms_source = v.source
    where id = new.client_id and not consentement_sms;
  end if;
  return null;
end;
$$;

create trigger comptes_clients_consentement_sms
  after insert on public.comptes_clients
  for each row execute function prive.consentement_sms_vers_fiche();

revoke execute on function
  prive.noter_consentement_sms(boolean, text),
  public.noter_consentement_sms(boolean, text),
  prive.consentement_sms_vers_fiche()
from public, anon;
revoke execute on function prive.consentement_sms_vers_fiche() from authenticated;
grant execute on function prive.noter_consentement_sms(boolean, text), public.noter_consentement_sms(boolean, text)
  to authenticated;
