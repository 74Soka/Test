-- =============================================================================
-- Article mis en avant (ex. le coffret de Noël) : affiché en tête des
-- suppléments (commandes et page publique), légèrement surligné en rouge.
-- Réglages → Catalogue → l'article → « Mettre en avant ».
-- Photo d'un article (articles.image) : chemin d'une image du site, par exemple
-- /produits/coffret-noel.jpg (dossier public/produits).
-- =============================================================================

alter table public.articles
  add column mis_en_avant boolean not null default false;

comment on column public.articles.mis_en_avant is
  'Supplément mis en avant : en tête des suppléments dans les commandes, surligné en rouge.';

alter table public.articles
  add column image text check (image ~ '^/produits/[a-z0-9-]+\.(jpg|png|webp)$');

comment on column public.articles.image is
  'Photo de l''article : chemin dans le dossier public du site (ex. /produits/coffret-noel.jpg).';

-- Page publique : photo et mise en avant des suppléments
create or replace function prive.paniers_publics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base date;
  v_ouverte date;
  v_semaine date;
  v_p public.parametres_commandes;
  v_r public.recettes;
begin
  -- La semaine en cours reste affichée jusqu'au dimanche 23 h (heure de Paris),
  -- puis la suivante : « une heure plus tard », on est déjà lundi
  v_base := (date_trunc('week', (now() at time zone 'Europe/Paris') + interval '1 hour'))::date;
  -- Semaine de la prochaine livraison encore ouverte aux commandes
  select (date_trunc('week', min(prive.prochaine_livraison(s.id))::timestamp))::date into v_ouverte
  from public.secteurs s
  where not s.interne;

  select min(semaine) into v_semaine from public.compositions where semaine >= v_base;
  select * into v_p from public.parametres_commandes;
  -- Recette de la même semaine que les paniers affichés (ou de la semaine à venir)
  select * into v_r from public.recettes where semaine = coalesce(v_semaine, v_base);

  return jsonb_build_object(
    'semaine', v_semaine,
    'paniers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'nom', a.nom,
        'prix_centimes', a.prix_centimes,
        'contenu', c.contenu
      ) order by a.ordre, a.nom)
      from public.articles a
      left join public.compositions c on c.article_id = a.id and c.semaine = v_semaine
      where a.actif and a.categorie = 'panier'
    ), '[]'::jsonb),
    'supplements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'nom', a.nom,
        'prix_centimes', a.prix_centimes,
        'image', a.image,
        'mis_en_avant', a.mis_en_avant
      ) order by a.mis_en_avant desc, a.ordre, a.nom)
      from public.articles a
      where a.actif and a.categorie = 'supplement'
    ), '[]'::jsonb),
    'secteurs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'nom', s.nom,
        'jour', s.jour,
        'creneau', s.creneau,
        'communes', coalesce((
          select jsonb_agg(sc.nom order by sc.nom)
          from public.secteur_communes sc where sc.secteur_id = s.id
        ), '[]'::jsonb)
      ) order by s.jour, s.creneau, s.nom)
      from public.secteurs s
      where not s.interne
    ), '[]'::jsonb),
    'commandes_ouvertes', coalesce(v_p.commandes_ouvertes, true),
    -- Paniers affichés d'une semaine déjà close (après la clôture, jusqu'au dimanche 23 h)
    'semaine_close', v_semaine is not null and (v_ouverte is null or v_semaine < v_ouverte),
    'cloture_jour', v_p.cloture_jour,
    'cloture_heure', to_char(v_p.cloture_heure, 'HH24:MI'),
    'message', v_p.message_clients,
    'parrainage_debut', (select f.parrainage_cadeaux_debut from public.parametres_fidelite f),
    'recette', case when v_r.semaine is null then null else jsonb_build_object(
      'titre', v_r.titre,
      'infos', v_r.infos,
      'ingredients', v_r.ingredients,
      'etapes', v_r.etapes,
      'astuce', v_r.astuce
    ) end
  );
end;
$$;
