-- Confiture offerte au parrain : le client qui commande en ligne choisit lui-même son parfum.
-- Avant, le cadeau (sans article imposé) ne pouvait être ajouté que par l'équipe : les parrains qui
-- commandaient en ligne ne le recevaient jamais. S'il ne choisit pas, la confiture reste due.

create or replace function prive.passer_commande(
  p_lignes jsonb,
  p_recompenses_gardees uuid[] default '{}',
  p_nouvelles_recompenses jsonb default '[]'::jsonb,
  p_notes text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_client uuid := prive.mon_client_id();
  v_actif boolean;
  v_secteur uuid;
  v_parrain uuid;
  v_ouvertes boolean;
  v_date date;
  v_commande uuid;
  v_statut public.statut_commande;
  v_date_commande date;
  v_recompenses jsonb := '[]'::jsonb;
  v_u record;
  v_r jsonb;
  v_rec public.recompenses;
  v_articles jsonb;
  v_debut date;
  v_id uuid;
begin
  if v_client is null then
    raise exception 'Votre compte n''est pas encore relié à une fiche client.' using errcode = 'PN030';
  end if;
  if p_nouvelles_recompenses is null or jsonb_typeof(p_nouvelles_recompenses) <> 'array' then
    raise exception 'Le contenu de la commande est invalide.' using errcode = 'PN010';
  end if;
  if length(p_notes) > 500 then
    raise exception 'Message trop long (500 caractères au plus).' using errcode = 'PN010';
  end if;

  select actif, secteur_id, parrain_id into v_actif, v_secteur, v_parrain
  from public.clients where id = v_client;
  if not v_actif then
    raise exception 'Votre compte est suspendu : contactez-nous pour commander.' using errcode = 'PN031';
  end if;

  select commandes_ouvertes into v_ouvertes from public.parametres_commandes;
  if not v_ouvertes then
    raise exception 'Les commandes en ligne sont fermées pour le moment.' using errcode = 'PN032';
  end if;

  v_date := prive.prochaine_livraison(v_secteur);
  if v_date is null then
    raise exception 'Aucune livraison n''est prévue prochainement pour votre secteur.' using errcode = 'PN033';
  end if;

  -- Commande déjà passée pour cette semaine (par le client ou par l'équipe) ?
  select id, statut, date_livraison into v_commande, v_statut, v_date_commande
  from public.commandes
  where client_id = v_client
    and semaine = date_trunc('week', v_date::timestamp)::date
    and statut <> 'annulee'
  for update;

  if v_commande is not null then
    if v_statut <> 'a_livrer' then
      raise exception 'Votre commande de cette semaine a déjà été livrée.' using errcode = 'PN034';
    end if;
    if now() >= prive.cloture_commandes(v_date_commande) then
      raise exception 'Les commandes de cette livraison sont closes : contactez-nous pour toute modification.'
        using errcode = 'PN036';
    end if;
    v_date := v_date_commande;

    -- Récompenses déjà sur la commande : les cadeaux de parrainage restent,
    -- les autres seulement si le client les garde (sinon, tampons rendus)
    for v_u in
      select ru.id, ru.recompense_id, ru.type
      from public.recompenses_utilisees ru
      where ru.commande_id = v_commande
    loop
      if v_u.type <> 'tampons' or v_u.id = any (coalesce(p_recompenses_gardees, '{}')) then
        v_recompenses := v_recompenses || jsonb_build_array(jsonb_build_object(
          'id', v_u.id,
          'recompense_id', v_u.recompense_id,
          'articles', coalesce((
            select jsonb_agg(jsonb_build_object('article_id', ca.article_id, 'quantite', ca.quantite))
            from public.cadeaux ca where ca.utilisation_id = v_u.id
          ), '[]'::jsonb)
        ));
      end if;
    end loop;
  end if;

  -- Nouvelles récompenses : celles payées en tampons, avec ce que la règle autorise
  -- (l'article imposé, ou N suppléments au choix), et la confiture due au parrain,
  -- dont il choisit le parfum (enregistrer_commande vérifie qu'elle lui est bien due)
  for v_r in select value from jsonb_array_elements(p_nouvelles_recompenses)
  loop
    select * into v_rec from public.recompenses
    where id = nullif(v_r ->> 'recompense_id', '')::uuid;
    if not found or not v_rec.actif
       or not (v_rec.type = 'tampons' or (v_rec.type = 'cadeau_parrain' and v_rec.article_id is null)) then
      raise exception 'Cette récompense n''est plus proposée.' using errcode = 'PN024';
    end if;

    if v_rec.article_id is not null then
      v_articles := jsonb_build_array(jsonb_build_object('article_id', v_rec.article_id, 'quantite', 1));
    else
      select coalesce(jsonb_agg(jsonb_build_object('article_id', s.article_id, 'quantite', s.quantite)), '[]'::jsonb)
      into v_articles
      from (
        select (x ->> 'article_id')::uuid as article_id, sum((x ->> 'quantite')::integer)::integer as quantite
        from jsonb_array_elements(coalesce(v_r -> 'articles', '[]'::jsonb)) x
        group by 1
        having sum((x ->> 'quantite')::integer) > 0
      ) s;

      if coalesce((select sum((a ->> 'quantite')::integer) from jsonb_array_elements(v_articles) a), 0)
           <> (case when v_rec.type = 'cadeau_parrain' then 1 else v_rec.nb_offerts end)
         or exists (
           select 1 from jsonb_array_elements(v_articles) a
           left join public.articles ar on ar.id = (a ->> 'article_id')::uuid
           where ar.id is null or not ar.actif or ar.categorie <> 'supplement'
              or (v_rec.type = 'cadeau_parrain' and ar.nom !~* '^confiture')
         ) then
        if v_rec.type = 'cadeau_parrain' then
          raise exception 'Choisissez une confiture parmi celles proposées.' using errcode = 'PN035';
        end if;
        raise exception using
          message = format('« %s » : choisissez %s supplément%s parmi ceux proposés.',
                           v_rec.nom, v_rec.nb_offerts, case when v_rec.nb_offerts > 1 then 's' else '' end),
          errcode = 'PN035';
      end if;
    end if;

    v_recompenses := v_recompenses || jsonb_build_array(
      jsonb_build_object('recompense_id', v_rec.id, 'articles', v_articles)
    );
  end loop;

  -- Cadeaux de parrainage dus, s'ils ne sont pas déjà sur la commande
  select parrainage_cadeaux_debut into v_debut from public.parametres_fidelite;
  for v_rec in
    select * from public.recompenses
    where type <> 'tampons' and actif and article_id is not null
    order by ordre
  loop
    continue when exists (
      select 1 from jsonb_array_elements(v_recompenses) x where x ->> 'recompense_id' = v_rec.id::text
    );
    if v_rec.type = 'bienvenue_filleul' then
      continue when v_parrain is null or v_date < v_debut;
      continue when exists (
        select 1 from public.commandes co
        where co.client_id = v_client and co.statut <> 'annulee'
          and co.id is distinct from v_commande and co.date_livraison < v_date
      );
      continue when exists (
        select 1 from public.recompenses_utilisees ru
        join public.commandes co on co.id = ru.commande_id
        where ru.type = 'bienvenue_filleul' and ru.filleul_id = v_client and co.statut <> 'annulee'
      );
    else
      continue when not exists (select 1 from public.confitures_parrain_dues d where d.client_id = v_client);
    end if;
    v_recompenses := v_recompenses || jsonb_build_array(jsonb_build_object(
      'recompense_id', v_rec.id,
      'articles', jsonb_build_array(jsonb_build_object('article_id', v_rec.article_id, 'quantite', 1))
    ));
  end loop;

  v_id := public.enregistrer_commande(v_client, v_date, p_lignes, p_notes, v_commande, v_recompenses);

  if v_commande is null then
    update public.commandes set source = 'client' where id = v_id;
  end if;

  return jsonb_build_object('commande_id', v_id, 'nouvelle', v_commande is null, 'date_livraison', v_date);
end;
$$;
