-- Commande habituelle (« abonnement » sans engagement) : le panier du client est commandé tout seul
-- chaque dimanche à 18 h pour la semaine suivante. Le client peut sauter une semaine, partir en vacances,
-- modifier ou annuler jusqu'à la clôture, ou tout arrêter. Un supplément habituel qui n'est plus au
-- catalogue est retiré, et on propose un supplément du même prix (accepté en un appui).

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------
create table public.commandes_habituelles (
  client_id uuid primary key references public.clients (id) on delete cascade,
  actif boolean not null default true,
  -- Dernière semaine (lundi) déjà traitée par la création automatique
  derniere_semaine date check (extract(isodow from derniere_semaine) = 1),
  -- Dernière création impossible (ex. plus aucun article au catalogue), pour l'équipe
  derniere_erreur text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.commandes_habituelles is
  'Commande habituelle d''un client : commandée toute seule chaque dimanche 18 h pour la semaine suivante.';

create trigger commandes_habituelles_updated_at before update on public.commandes_habituelles
  for each row execute function public.maj_updated_at();

create table public.lignes_habituelles (
  client_id uuid not null references public.commandes_habituelles (client_id) on delete cascade,
  article_id uuid not null references public.articles (id) on delete cascade,
  quantite smallint not null check (quantite between 1 and 99),
  primary key (client_id, article_id)
);

create index lignes_habituelles_article_idx on public.lignes_habituelles (article_id);

create table public.absences_habituelles (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.commandes_habituelles (client_id) on delete cascade,
  du date not null,
  au date not null,
  created_at timestamptz not null default now(),
  constraint absences_habituelles_dates check (au >= du and au - du <= 366)
);

create index absences_habituelles_client_idx on public.absences_habituelles (client_id, au);

-- Commande créée par la commande habituelle
alter table public.commandes add column automatique boolean not null default false;

-- Supplément du même prix proposé à la place d'un supplément habituel qui n'est plus proposé
create table public.remplacements_proposes (
  id uuid primary key default gen_random_uuid(),
  commande_id uuid not null references public.commandes (id) on delete cascade,
  retire_libelle text not null,
  propose_article_id uuid not null references public.articles (id) on delete cascade,
  reponse text check (reponse in ('acceptee', 'refusee')),
  repondu_le timestamptz,
  created_at timestamptz not null default now(),
  unique (commande_id, propose_article_id)
);

create index remplacements_proposes_article_idx on public.remplacements_proposes (propose_article_id);

-- -----------------------------------------------------------------------------
-- 2. Règles communes
-- -----------------------------------------------------------------------------

-- Semaine (lundi) que la prochaine création automatique traitera : celle qui suit le prochain
-- dimanche 18 h (heure de Paris)
create function prive.semaine_habituelle_suivante(p_maintenant timestamptz default now())
returns date
language sql
stable
set search_path = ''
as $$
  select (date_trunc('week', (p_maintenant at time zone 'Europe/Paris') + interval '6 hours')::date + 7);
$$;

-- Lignes vérifiées : articles du catalogue actifs, quantités de 1 à 99, au moins un panier
-- ou 30 € de suppléments. Renvoie [{article_id, quantite}] regroupé.
create function prive.verifier_lignes_habituelles(p_lignes jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v jsonb;
begin
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' then
    raise exception 'Le contenu de la commande est invalide.' using errcode = 'PN010';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('article_id', article_id, 'quantite', quantite)), '[]'::jsonb)
  into v
  from (
    select (e ->> 'article_id')::uuid as article_id, sum((e ->> 'quantite')::integer)::integer as quantite
    from jsonb_array_elements(p_lignes) e
    group by 1
    having sum((e ->> 'quantite')::integer) > 0
  ) r;

  if exists (
    select 1 from jsonb_to_recordset(v) d(article_id uuid, quantite integer)
    left join public.articles a on a.id = d.article_id
    where a.id is null or not a.actif or d.quantite > 99
  ) then
    raise exception 'Un article n''est plus proposé, ou la quantité est trop élevée.' using errcode = 'PN060';
  end if;

  if not exists (
    select 1 from jsonb_to_recordset(v) d(article_id uuid, quantite integer)
    join public.articles a on a.id = d.article_id
    where a.categorie = 'panier'
  ) and (
    select coalesce(sum(d.quantite * a.prix_centimes), 0)
    from jsonb_to_recordset(v) d(article_id uuid, quantite integer)
    join public.articles a on a.id = d.article_id
  ) < prive.minimum_sans_panier_centimes() then
    raise exception 'Choisissez au moins un panier, ou 30 € de suppléments.' using errcode = 'PN002';
  end if;
  return v;
end;
$$;

-- Enregistre (ou met à jour) la commande habituelle d'un client
create function prive.definir_commande_habituelle(p_client_id uuid, p_lignes jsonb)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v jsonb := prive.verifier_lignes_habituelles(p_lignes);
begin
  if not exists (select 1 from public.clients where id = p_client_id) then
    raise exception 'Client introuvable.' using errcode = 'PN011';
  end if;
  insert into public.commandes_habituelles (client_id, actif, derniere_erreur)
  values (p_client_id, true, null)
  on conflict (client_id) do update set actif = true, derniere_erreur = null;

  delete from public.lignes_habituelles l
  where l.client_id = p_client_id
    and not exists (
      select 1 from jsonb_to_recordset(v) d(article_id uuid, quantite integer) where d.article_id = l.article_id
    );
  insert into public.lignes_habituelles (client_id, article_id, quantite)
  select p_client_id, d.article_id, d.quantite
  from jsonb_to_recordset(v) d(article_id uuid, quantite integer)
  on conflict (client_id, article_id) do update set quantite = excluded.quantite;
end;
$$;

-- Absence (vacances, ou une seule semaine) : les commandes automatiques déjà créées dans ces dates,
-- encore à livrer et pas encore closes, sont annulées. Renvoie le nombre de commandes annulées et
-- le nombre de commandes déjà closes (qui restent).
create function prive.ajouter_absence_habituelle(p_client_id uuid, p_du date, p_au date)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_annulees integer;
  v_closes integer;
begin
  if p_du is null or p_au is null or p_au < p_du or p_au - p_du > 366 then
    raise exception 'Vérifiez les dates : la date de retour doit suivre la date de départ (un an au plus).'
      using errcode = 'PN061';
  end if;
  if p_au < (now() at time zone 'Europe/Paris')::date then
    raise exception 'Ces dates sont déjà passées.' using errcode = 'PN061';
  end if;
  if not exists (select 1 from public.commandes_habituelles where client_id = p_client_id) then
    raise exception 'Pas de commande habituelle pour ce client.' using errcode = 'PN062';
  end if;

  insert into public.absences_habituelles (client_id, du, au) values (p_client_id, p_du, p_au);

  with annulees as (
    update public.commandes c
    set statut = 'annulee', livree_le = null
    where c.client_id = p_client_id and c.automatique and c.statut = 'a_livrer'
      and c.date_livraison between p_du and p_au
      and now() < prive.cloture_commandes(c.date_livraison)
    returning 1
  )
  select count(*) into v_annulees from annulees;

  select count(*) into v_closes
  from public.commandes c
  where c.client_id = p_client_id and c.automatique and c.statut = 'a_livrer'
    and c.date_livraison between p_du and p_au;

  return jsonb_build_object('annulees', v_annulees, 'closes', v_closes);
end;
$$;

-- Supplément du même prix, pour remplacer un supplément qui n'est plus proposé : actif, pas déjà
-- dans la commande ni déjà proposé, pas dans « ce que je n'aime pas » ; mis en avant d'abord
create function prive.remplacant_meme_prix(p_commande_id uuid, p_prix integer)
returns uuid
language sql
stable
set search_path = ''
as $$
  select a.id
  from public.articles a
  join public.commandes co on co.id = p_commande_id
  join public.clients c on c.id = co.client_id
  where a.actif and a.categorie = 'supplement' and a.prix_centimes = p_prix
    and not exists (select 1 from public.lignes_commande l where l.commande_id = p_commande_id and l.article_id = a.id)
    and not exists (
      select 1 from public.remplacements_proposes r where r.commande_id = p_commande_id and r.propose_article_id = a.id
    )
    and not exists (
      select 1 from unnest(c.non_aimes) n
      where position(lower(n) in lower(a.nom)) > 0
    )
  order by a.mis_en_avant desc, a.ordre, a.nom
  limit 1;
$$;

-- -----------------------------------------------------------------------------
-- 3. Création automatique (dimanche 18 h)
-- -----------------------------------------------------------------------------
create function prive.creer_commandes_habituelles(p_semaine date default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_semaine date := coalesce(p_semaine, prive.semaine_habituelle_suivante());
  v_h record;
  v_date date;
  v_lignes jsonb;
  v_recompenses jsonb;
  v_rec public.recompenses;
  v_debut date;
  v_id uuid;
  v_retire record;
  v_remplacant uuid;
  v_nb integer := 0;
begin
  if extract(isodow from v_semaine) <> 1 then
    raise exception 'La semaine doit commencer un lundi.' using errcode = 'PN010';
  end if;
  -- Fermeture (vacances de l'équipe) : rien n'est créé, la semaine sera reprise si on rouvre à temps
  if not (select commandes_ouvertes from public.parametres_commandes) then
    return 0;
  end if;
  select parrainage_cadeaux_debut into v_debut from public.parametres_fidelite;

  for v_h in
    select h.client_id, c.parrain_id, s.jour
    from public.commandes_habituelles h
    join public.clients c on c.id = h.client_id
    join public.secteurs s on s.id = c.secteur_id
    where h.actif and c.actif and (h.derniere_semaine is null or h.derniere_semaine < v_semaine)
    order by h.client_id
    for update of h
  loop
    update public.commandes_habituelles set derniere_semaine = v_semaine where client_id = v_h.client_id;
    v_date := v_semaine + (v_h.jour - 1);

    continue when exists (
      select 1 from public.absences_habituelles a
      where a.client_id = v_h.client_id and v_date between a.du and a.au
    );
    -- Une commande existe déjà cette semaine (passée par le client ou l'équipe) : on n'y touche pas
    continue when exists (
      select 1 from public.commandes co
      where co.client_id = v_h.client_id and co.semaine = v_semaine and co.statut <> 'annulee'
    );

    select coalesce(jsonb_agg(jsonb_build_object('article_id', l.article_id, 'quantite', l.quantite)), '[]'::jsonb)
    into v_lignes
    from public.lignes_habituelles l
    join public.articles a on a.id = l.article_id
    where l.client_id = v_h.client_id and a.actif;

    -- Cadeaux de parrainage dus (comme pour une commande passée en ligne)
    v_recompenses := '[]'::jsonb;
    for v_rec in
      select * from public.recompenses
      where type <> 'tampons' and actif and article_id is not null
      order by ordre
    loop
      if v_rec.type = 'bienvenue_filleul' then
        continue when v_h.parrain_id is null or v_date < v_debut;
        continue when exists (
          select 1 from public.commandes co
          where co.client_id = v_h.client_id and co.statut <> 'annulee' and co.date_livraison < v_date
        );
        continue when exists (
          select 1 from public.recompenses_utilisees ru
          join public.commandes co on co.id = ru.commande_id
          where ru.type = 'bienvenue_filleul' and ru.filleul_id = v_h.client_id and co.statut <> 'annulee'
        );
      else
        continue when not exists (select 1 from public.confitures_parrain_dues d where d.client_id = v_h.client_id);
      end if;
      v_recompenses := v_recompenses || jsonb_build_array(jsonb_build_object(
        'recompense_id', v_rec.id,
        'articles', jsonb_build_array(jsonb_build_object('article_id', v_rec.article_id, 'quantite', 1))
      ));
    end loop;

    begin
      v_id := public.enregistrer_commande(v_h.client_id, v_date, v_lignes, null, null, v_recompenses);
      update public.commandes set automatique = true where id = v_id;
      update public.commandes_habituelles set derniere_erreur = null where client_id = v_h.client_id;
      v_nb := v_nb + 1;

      -- Suppléments habituels qui ne sont plus proposés : on propose un supplément du même prix
      for v_retire in
        select a.nom, a.prix_centimes
        from public.lignes_habituelles l
        join public.articles a on a.id = l.article_id
        where l.client_id = v_h.client_id and not a.actif and a.categorie = 'supplement'
        order by a.ordre, a.nom
      loop
        v_remplacant := prive.remplacant_meme_prix(v_id, v_retire.prix_centimes);
        if v_remplacant is not null then
          insert into public.remplacements_proposes (commande_id, retire_libelle, propose_article_id)
          values (v_id, v_retire.nom, v_remplacant);
        end if;
      end loop;
    exception when others then
      update public.commandes_habituelles set derniere_erreur = left(sqlerrm, 300) where client_id = v_h.client_id;
    end;
  end loop;
  return v_nb;
end;
$$;

-- Toutes les heures le dimanche à 16 h et 17 h UTC (= 18 h à Paris, heure d'été ou d'hiver) ;
-- la fonction ne fait rien hors de 18 h à Paris
create function prive.creation_habituelle_planifiee()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if extract(hour from now() at time zone 'Europe/Paris') <> 18
     or extract(isodow from now() at time zone 'Europe/Paris') <> 7 then
    return 0;
  end if;
  return prive.creer_commandes_habituelles();
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Fonctions du client (son propre compte) et de l'équipe (admin)
-- -----------------------------------------------------------------------------
create function prive.client_ou_admin(p_client_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_moi uuid := prive.mon_client_id();
begin
  if p_client_id is null then
    if v_moi is null then
      raise exception 'Votre compte n''est pas encore relié à une fiche client.' using errcode = 'PN059';
    end if;
    return v_moi;
  end if;
  if prive.est_admin() or p_client_id = v_moi then
    return p_client_id;
  end if;
  raise exception 'Accès refusé.' using errcode = '42501';
end;
$$;

create function prive.enregistrer_commande_habituelle(p_lignes jsonb, p_client_id uuid default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform prive.definir_commande_habituelle(prive.client_ou_admin(p_client_id), p_lignes);
end;
$$;

create function prive.arreter_commande_habituelle(p_client_id uuid default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.commandes_habituelles set actif = false where client_id = prive.client_ou_admin(p_client_id);
end;
$$;

create function prive.noter_absence_habituelle(p_du date, p_au date, p_client_id uuid default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  return prive.ajouter_absence_habituelle(prive.client_ou_admin(p_client_id), p_du, p_au);
end;
$$;

create function prive.supprimer_absence_habituelle(p_absence_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_client uuid;
begin
  select client_id into v_client from public.absences_habituelles where id = p_absence_id;
  if v_client is null then
    raise exception 'Absence introuvable.' using errcode = 'PN062';
  end if;
  perform prive.client_ou_admin(v_client);
  delete from public.absences_habituelles where id = p_absence_id;
end;
$$;

-- Le client accepte (ou refuse) le supplément proposé : ajouté à sa commande au prix du catalogue
create function prive.repondre_remplacement(p_id uuid, p_accepte boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.remplacements_proposes;
  v_co public.commandes;
  v_a public.articles;
begin
  select * into v from public.remplacements_proposes where id = p_id for update;
  if not found then
    raise exception 'Proposition introuvable.' using errcode = 'PN062';
  end if;
  select * into v_co from public.commandes where id = v.commande_id for update;
  perform prive.client_ou_admin(v_co.client_id);
  if v.reponse is not null then
    raise exception 'Vous avez déjà répondu.' using errcode = 'PN062';
  end if;
  if coalesce(p_accepte, false) then
    if v_co.statut <> 'a_livrer' or now() >= prive.cloture_commandes(v_co.date_livraison) then
      raise exception 'Les commandes de cette livraison sont closes : contactez-nous pour toute modification.'
        using errcode = 'PN036';
    end if;
    select * into v_a from public.articles where id = v.propose_article_id;
    if not v_a.actif then
      raise exception 'Ce supplément n''est plus proposé.' using errcode = 'PN004';
    end if;
    insert into public.lignes_commande (commande_id, article_id, libelle, categorie, quantite, prix_unitaire_centimes)
    values (v_co.id, v_a.id, v_a.nom, v_a.categorie, 1, v_a.prix_centimes)
    on conflict (commande_id, article_id) do update set quantite = least(public.lignes_commande.quantite + 1, 99);
  end if;
  update public.remplacements_proposes
  set reponse = case when coalesce(p_accepte, false) then 'acceptee' else 'refusee' end, repondu_le = now()
  where id = p_id;
end;
$$;

-- Rappel du jeudi aux clients dont la commande habituelle est prête : « vous n'avez rien à faire »
create function prive.rappels_habituels_a_envoyer(p_jeton text)
returns table (
  client_id uuid,
  prenom text,
  date_livraison date,
  cloture timestamptz,
  endpoint text,
  p256dh text,
  auth text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not prive.jeton_valide(p_jeton) then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  return query
    with a_rappeler as (
      select c.id, c.prenom, co.date_livraison as jour, prive.cloture_commandes(co.date_livraison) as fin
      from public.commandes co
      join public.clients c on c.id = co.client_id
      where co.automatique and co.statut = 'a_livrer'
        and now() < prive.cloture_commandes(co.date_livraison)
        and prive.cloture_commandes(co.date_livraison) <= now() + interval '48 hours'
    ),
    reserves as (
      insert into public.rappels_envoyes (client_id, date_livraison, moment)
      select r.id, r.jour, 'midi' from a_rappeler r
      on conflict do nothing
      returning rappels_envoyes.client_id
    )
    select r.id, r.prenom, r.jour, r.fin, a.endpoint, a.p256dh, a.auth
    from a_rappeler r
    join reserves s on s.client_id = r.id
    join public.comptes_clients cc on cc.client_id = r.id
    join public.abonnements_push a on a.user_id = cc.user_id;
end;
$$;

-- Enveloppes publiques (SECURITY INVOKER)
create function public.enregistrer_commande_habituelle(p_lignes jsonb, p_client_id uuid default null)
returns void language plpgsql volatile security invoker set search_path = ''
as $$ begin perform prive.enregistrer_commande_habituelle(p_lignes, p_client_id); end; $$;

create function public.arreter_commande_habituelle(p_client_id uuid default null)
returns void language plpgsql volatile security invoker set search_path = ''
as $$ begin perform prive.arreter_commande_habituelle(p_client_id); end; $$;

create function public.noter_absence_habituelle(p_du date, p_au date, p_client_id uuid default null)
returns jsonb language plpgsql volatile security invoker set search_path = ''
as $$ begin return prive.noter_absence_habituelle(p_du, p_au, p_client_id); end; $$;

create function public.supprimer_absence_habituelle(p_absence_id uuid)
returns void language plpgsql volatile security invoker set search_path = ''
as $$ begin perform prive.supprimer_absence_habituelle(p_absence_id); end; $$;

create function public.repondre_remplacement(p_id uuid, p_accepte boolean)
returns void language plpgsql volatile security invoker set search_path = ''
as $$ begin perform prive.repondre_remplacement(p_id, p_accepte); end; $$;

create function public.semaine_habituelle_suivante()
returns date language sql stable security invoker set search_path = ''
as $$ select prive.semaine_habituelle_suivante(); $$;

create function public.rappels_habituels_a_envoyer(p_jeton text)
returns table (
  client_id uuid, prenom text, date_livraison date, cloture timestamptz, endpoint text, p256dh text, auth text
)
language plpgsql volatile security invoker set search_path = ''
as $$ begin return query select * from prive.rappels_habituels_a_envoyer(p_jeton); end; $$;

-- -----------------------------------------------------------------------------
-- 5. RLS : l'équipe (admin) voit tout ; le client ne voit que les siennes. Écritures par les fonctions.
-- -----------------------------------------------------------------------------
alter table public.commandes_habituelles enable row level security;
alter table public.lignes_habituelles enable row level security;
alter table public.absences_habituelles enable row level security;
alter table public.remplacements_proposes enable row level security;

create policy commandes_habituelles_lecture on public.commandes_habituelles
  for select to authenticated
  using ((select prive.est_admin()) or client_id = (select prive.mon_client_id()));
create policy lignes_habituelles_lecture on public.lignes_habituelles
  for select to authenticated
  using ((select prive.est_admin()) or client_id = (select prive.mon_client_id()));
create policy absences_habituelles_lecture on public.absences_habituelles
  for select to authenticated
  using ((select prive.est_admin()) or client_id = (select prive.mon_client_id()));
create policy remplacements_proposes_lecture on public.remplacements_proposes
  for select to authenticated
  using (
    (select prive.est_admin())
    or commande_id in (select c.id from public.commandes c where c.client_id = (select prive.mon_client_id()))
  );

revoke all on table public.commandes_habituelles, public.lignes_habituelles, public.absences_habituelles,
  public.remplacements_proposes from anon;
revoke insert, update, delete on table public.commandes_habituelles, public.lignes_habituelles,
  public.absences_habituelles, public.remplacements_proposes from authenticated;
grant select on table public.commandes_habituelles, public.lignes_habituelles, public.absences_habituelles,
  public.remplacements_proposes to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Droits sur les fonctions
-- -----------------------------------------------------------------------------
revoke execute on function
  prive.semaine_habituelle_suivante(timestamptz),
  prive.verifier_lignes_habituelles(jsonb),
  prive.definir_commande_habituelle(uuid, jsonb),
  prive.ajouter_absence_habituelle(uuid, date, date),
  prive.remplacant_meme_prix(uuid, integer),
  prive.creer_commandes_habituelles(date),
  prive.creation_habituelle_planifiee(),
  prive.client_ou_admin(uuid),
  prive.enregistrer_commande_habituelle(jsonb, uuid),
  prive.arreter_commande_habituelle(uuid),
  prive.noter_absence_habituelle(date, date, uuid),
  prive.supprimer_absence_habituelle(uuid),
  prive.repondre_remplacement(uuid, boolean),
  prive.rappels_habituels_a_envoyer(text)
from public, anon, authenticated;

grant execute on function
  prive.semaine_habituelle_suivante(timestamptz),
  prive.enregistrer_commande_habituelle(jsonb, uuid),
  prive.arreter_commande_habituelle(uuid),
  prive.noter_absence_habituelle(date, date, uuid),
  prive.supprimer_absence_habituelle(uuid),
  prive.repondre_remplacement(uuid, boolean)
to authenticated;

-- Robot (jeton exigé)
grant execute on function prive.rappels_habituels_a_envoyer(text) to anon, authenticated;

revoke execute on function
  public.enregistrer_commande_habituelle(jsonb, uuid),
  public.arreter_commande_habituelle(uuid),
  public.noter_absence_habituelle(date, date, uuid),
  public.supprimer_absence_habituelle(uuid),
  public.repondre_remplacement(uuid, boolean),
  public.semaine_habituelle_suivante(),
  public.rappels_habituels_a_envoyer(text)
from public, anon;

grant execute on function
  public.enregistrer_commande_habituelle(jsonb, uuid),
  public.arreter_commande_habituelle(uuid),
  public.noter_absence_habituelle(date, date, uuid),
  public.supprimer_absence_habituelle(uuid),
  public.repondre_remplacement(uuid, boolean),
  public.semaine_habituelle_suivante()
to authenticated;

grant execute on function public.rappels_habituels_a_envoyer(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. Planification : chaque dimanche à 18 h (heure de Paris)
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('commandes-habituelles', '0 16,17 * * 0', 'select prive.creation_habituelle_planifiee()');
  end if;
end;
$$;
