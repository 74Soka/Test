-- Onglet « Recettes » de l'espace client : les clients lisent les recettes passées et celle de la semaine
-- affichée (comme la page publique : la semaine en cours jusqu'au dimanche 23 h, ou la prochaine semaine
-- dont la composition est publiée). Les recettes préparées plus loin à l'avance restent cachées.

create function prive.derniere_semaine_recette_visible()
returns date
language sql
stable
security definer
set search_path = ''
as $$
  with base as (
    select (date_trunc('week', (now() at time zone 'Europe/Paris') + interval '1 hour'))::date as lundi
  )
  select coalesce((select min(c.semaine) from public.compositions c, base where c.semaine >= base.lundi), base.lundi)
  from base;
$$;

revoke execute on function prive.derniere_semaine_recette_visible() from public, anon;
grant execute on function prive.derniere_semaine_recette_visible() to authenticated;

create policy recettes_lecture_clients on public.recettes
  for select to authenticated
  using (
    (select prive.mon_client_id()) is not null
    and semaine <= (select prive.derniere_semaine_recette_visible())
  );
