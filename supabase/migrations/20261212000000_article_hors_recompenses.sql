-- =============================================================================
-- Article qu'on ne peut pas prendre en cadeau avec les graines (ex. le coffret
-- de Noël) : absent des choix de récompense, et refusé par la base si on
-- essaie quand même. Réglages → Catalogue → « Pas en cadeau avec les graines ».
-- =============================================================================

alter table public.articles
  add column hors_recompenses boolean not null default false;

comment on column public.articles.hors_recompenses is
  'Ne peut pas être choisi comme cadeau d''une récompense payée en graines.';

create function prive.verifier_cadeau_autorise()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.articles a
    join public.recompenses_utilisees ru on ru.id = new.utilisation_id
    join public.recompenses r on r.id = ru.recompense_id
    where a.id = new.article_id and a.hors_recompenses and r.type = 'tampons'
  ) then
    raise exception '« % » ne peut pas être pris en cadeau avec les graines.', new.libelle using errcode = 'PN057';
  end if;
  return new;
end;
$$;

revoke execute on function prive.verifier_cadeau_autorise() from public, anon, authenticated;

create trigger cadeaux_verifier_autorise
  before insert or update of article_id on public.cadeaux
  for each row execute function prive.verifier_cadeau_autorise();
