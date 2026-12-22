-- Bon cadeau : un client offre 30 €, 50 € ou un montant libre. Le bon s'ajoute à sa prochaine commande
-- (ligne « 🎁 Bon cadeau … »), réglée au livreur avec le reste. Le code est donné tout de suite.
-- Le bénéficiaire saisit le code dans son espace : le montant devient un avoir sur son compte, déduit de
-- sa prochaine livraison, une fois le bon payé, ou tout de suite si l'acheteur est livré le même
-- week-end (vendredi, samedi, dimanche) que lui. Valable 1 an. L'équipe peut créer des bons (payés).

create table public.bons_cadeaux (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  montant_centimes integer not null check (montant_centimes between 1000 and 50000),
  -- Acheteur (client) et sa commande qui porte la ligne du bon ; vide pour un bon créé par l'équipe
  acheteur_id uuid references public.clients (id) on delete set null,
  commande_id uuid references public.commandes (id) on delete set null,
  pour text check (length(btrim(pour)) between 1 and 60),
  message text check (length(message) <= 200),
  note_equipe text check (length(note_equipe) <= 200),
  paye_le timestamptz,
  annule_le timestamptz,
  expire_le date not null default ((now() at time zone 'Europe/Paris')::date + interval '1 year')::date,
  beneficiaire_id uuid references public.clients (id) on delete set null,
  utilise_le timestamptz,
  -- Avoir créé sur le compte du bénéficiaire
  mouvement_id uuid,
  cree_par uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index bons_cadeaux_acheteur_idx on public.bons_cadeaux (acheteur_id);
create index bons_cadeaux_beneficiaire_idx on public.bons_cadeaux (beneficiaire_id);
create index bons_cadeaux_commande_idx on public.bons_cadeaux (commande_id);

comment on table public.bons_cadeaux is
  'Bons cadeaux : payés avec la commande de l''acheteur, crédités en avoir sur le compte du bénéficiaire.';

alter table public.bons_cadeaux enable row level security;

-- L'équipe (admin) voit tout ; un client voit les bons qu'il a offerts ou reçus
create policy bons_cadeaux_lecture on public.bons_cadeaux
  for select to authenticated
  using (
    (select prive.est_admin())
    or acheteur_id = (select prive.mon_client_id())
    or beneficiaire_id = (select prive.mon_client_id())
  );

revoke all on table public.bons_cadeaux from anon, authenticated;
grant select on table public.bons_cadeaux to authenticated;

-- -----------------------------------------------------------------------------
-- Règles
-- -----------------------------------------------------------------------------
create function prive.nouveau_code_bon()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    select string_agg(substr(v_alphabet, 1 + floor(random() * 32)::integer, 1), '')
    into v_code from generate_series(1, 8);
    exit when not exists (select 1 from public.bons_cadeaux where code = v_code);
  end loop;
  return v_code;
end;
$$;

-- « ABCD-EFGH » ou « abcd efgh » → « ABCDEFGH »
create function prive.normaliser_code_bon(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$ select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')); $$;

create function prive.libelle_ligne_bon(p_code text, p_montant integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select '🎁 Bon cadeau ' || (p_montant / 100)::text
         || case when p_montant % 100 <> 0 then ',' || lpad((p_montant % 100)::text, 2, '0') else '' end
         || ' € (' || substr(p_code, 1, 4) || '-' || substr(p_code, 5, 4) || ')';
$$;

-- Met les bons à jour : payés, annulés, crédités au bénéficiaire. Appelée après chaque changement de
-- commande ou de compte (la table reste petite).
create function prive.mettre_a_jour_bons()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v record;
  v_mvt uuid;
begin
  -- Payé : la commande de l'acheteur est livrée et réglée (« Livré et payé », ou dû réglé ensuite),
  -- et la ligne du bon est toujours sur la commande
  update public.bons_cadeaux b
  set paye_le = now()
  from public.commandes c
  where b.paye_le is null and b.annule_le is null and c.id = b.commande_id and c.statut = 'livree'
    and exists (
      select 1 from public.lignes_commande l
      where l.commande_id = c.id and l.article_id is null and l.libelle like '%(' || substr(b.code, 1, 4) || '-' || substr(b.code, 5, 4) || ')'
    )
    and (
      c.payee is true
      or coalesce((select sum(m.montant_centimes) from public.mouvements_compte m where m.client_id = c.client_id), 0) <= 0
    );

  -- Annulé : pas encore payé et sa commande est annulée ou supprimée ; l'avoir déjà donné est repris
  for v in
    select b.id, b.mouvement_id
    from public.bons_cadeaux b
    left join public.commandes c on c.id = b.commande_id
    where b.paye_le is null and b.annule_le is null and (c.id is null or c.statut = 'annulee')
    for update of b
  loop
    update public.bons_cadeaux set annule_le = now(), mouvement_id = null where id = v.id;
    if v.mouvement_id is not null then
      delete from public.mouvements_compte where id = v.mouvement_id;
    end if;
  end loop;

  -- Crédit : bon utilisé, pas encore crédité ; payé, ou acheteur livré le même week-end que le bénéficiaire
  for v in
    select b.id, b.code, b.montant_centimes, b.beneficiaire_id, a.prenom as acheteur
    from public.bons_cadeaux b
    left join public.clients a on a.id = b.acheteur_id
    where b.annule_le is null and b.beneficiaire_id is not null and b.mouvement_id is null
      and (
        b.paye_le is not null
        or exists (
          select 1 from public.commandes ca
          join public.commandes cb on cb.client_id = b.beneficiaire_id
            and cb.statut = 'a_livrer' and cb.semaine = ca.semaine
          where ca.id = b.commande_id and ca.statut in ('a_livrer', 'livree')
        )
      )
    for update of b
  loop
    v_mvt := gen_random_uuid();
    update public.bons_cadeaux set mouvement_id = v_mvt where id = v.id;
    insert into public.mouvements_compte (id, client_id, montant_centimes, motif, note, par)
    values (
      v_mvt, v.beneficiaire_id, -v.montant_centimes, 'ajustement',
      left('🎁 Bon cadeau ' || substr(v.code, 1, 4) || '-' || substr(v.code, 5, 4)
           || coalesce(' offert par ' || nullif(btrim(v.acheteur), ''), ''), 200),
      null
    );
  end loop;
end;
$$;

create function prive.bons_apres_changement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Les avoirs créés ici ne relancent pas la mise à jour
  if pg_trigger_depth() > 1 and tg_table_name = 'mouvements_compte' then
    return null;
  end if;
  if exists (select 1 from public.bons_cadeaux where annule_le is null and (paye_le is null or mouvement_id is null)) then
    perform prive.mettre_a_jour_bons();
  end if;
  return null;
end;
$$;

-- Après les triggers du compte (ordre alphabétique : « commandes_compte… » puis « commandes_valider_bons »)
create trigger commandes_valider_bons
  after insert or update or delete on public.commandes
  for each statement execute function prive.bons_apres_changement();
create trigger mouvements_valider_bons
  after insert on public.mouvements_compte
  for each statement execute function prive.bons_apres_changement();
create trigger lignes_valider_bons
  after insert or update or delete on public.lignes_commande
  for each statement execute function prive.bons_apres_changement();

-- -----------------------------------------------------------------------------
-- Le client offre un bon : ajouté à sa commande à venir (avant la clôture). Renvoie le code.
-- -----------------------------------------------------------------------------
create function prive.offrir_bon_cadeau(p_montant_centimes integer, p_pour text, p_message text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_client uuid := prive.mon_client_id();
  v_co public.commandes;
  v_code text;
  v_id uuid;
begin
  if v_client is null then
    raise exception 'Votre compte n''est pas encore relié à une fiche client.' using errcode = 'PN059';
  end if;
  if p_montant_centimes is null or p_montant_centimes < 1000 or p_montant_centimes > 50000
     or p_montant_centimes % 100 <> 0 then
    raise exception 'Choisissez un montant en euros, de 10 € à 500 €.' using errcode = 'PN066';
  end if;
  if length(btrim(coalesce(p_pour, ''))) not between 1 and 60 or length(coalesce(p_message, '')) > 200 then
    raise exception 'Indiquez pour qui est le bon (60 caractères au plus), et un message de 200 caractères au plus.'
      using errcode = 'PN066';
  end if;

  select * into v_co from public.commandes
  where client_id = v_client and statut = 'a_livrer'
    and date_livraison >= (now() at time zone 'Europe/Paris')::date
    and now() < prive.cloture_commandes(date_livraison)
  order by date_livraison
  limit 1
  for update;
  if not found then
    raise exception 'Passez d''abord votre commande de la semaine : le bon s''y ajoute, et vous le réglez au livreur.'
      using errcode = 'PN065';
  end if;

  v_code := prive.nouveau_code_bon();
  insert into public.bons_cadeaux (code, montant_centimes, acheteur_id, commande_id, pour, message)
  values (v_code, p_montant_centimes, v_client, v_co.id, btrim(p_pour), nullif(btrim(coalesce(p_message, '')), ''))
  returning id into v_id;
  insert into public.lignes_commande (commande_id, article_id, libelle, categorie, quantite, prix_unitaire_centimes)
  values (v_co.id, null, prive.libelle_ligne_bon(v_code, p_montant_centimes), 'supplement', 1, p_montant_centimes);

  return jsonb_build_object('id', v_id, 'code', v_code, 'date_livraison', v_co.date_livraison);
end;
$$;

-- Le bénéficiaire (ou l'équipe pour un client) utilise un code
create function prive.utiliser_bon_cadeau(p_code text, p_client_id uuid default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_client uuid;
  v public.bons_cadeaux;
begin
  if p_client_id is not null then
    if not prive.est_admin() then
      raise exception 'Accès refusé.' using errcode = '42501';
    end if;
    v_client := p_client_id;
  else
    v_client := prive.mon_client_id();
    if v_client is null then
      raise exception 'Votre compte n''est pas encore relié à une fiche client.' using errcode = 'PN059';
    end if;
  end if;

  select * into v from public.bons_cadeaux where code = prive.normaliser_code_bon(p_code) for update;
  if not found or v.annule_le is not null then
    raise exception 'Ce code n''existe pas : vérifiez-le (8 lettres et chiffres).' using errcode = 'PN067';
  end if;
  if v.beneficiaire_id is not null then
    if v.beneficiaire_id = v_client then
      raise exception 'Vous avez déjà utilisé ce bon.' using errcode = 'PN067';
    end if;
    raise exception 'Ce bon a déjà été utilisé.' using errcode = 'PN067';
  end if;
  if v.expire_le < (now() at time zone 'Europe/Paris')::date then
    raise exception 'Ce bon a expiré (valable 1 an).' using errcode = 'PN067';
  end if;
  if v.acheteur_id = v_client then
    raise exception 'C''est vous qui offrez ce bon : transmettez le code à la personne qui le reçoit.'
      using errcode = 'PN068';
  end if;

  update public.bons_cadeaux set beneficiaire_id = v_client, utilise_le = now() where id = v.id;
  perform prive.mettre_a_jour_bons();
  select * into v from public.bons_cadeaux where id = v.id;
  return jsonb_build_object('montant_centimes', v.montant_centimes, 'credite', v.mouvement_id is not null);
end;
$$;

-- L'équipe crée un bon déjà payé (vendu au marché, geste commercial…)
create function prive.creer_bon_cadeau_equipe(p_montant_centimes integer, p_pour text, p_note text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not prive.est_admin() then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  if p_montant_centimes is null or p_montant_centimes < 1000 or p_montant_centimes > 50000 then
    raise exception 'Choisissez un montant de 10 € à 500 €.' using errcode = 'PN066';
  end if;
  v_code := prive.nouveau_code_bon();
  insert into public.bons_cadeaux (code, montant_centimes, pour, note_equipe, paye_le)
  values (v_code, p_montant_centimes, nullif(btrim(coalesce(p_pour, '')), ''), nullif(btrim(coalesce(p_note, '')), ''), now());
  return v_code;
end;
$$;

-- L'équipe note un bon payé (réglé à part) ou l'annule
create function prive.changer_bon_cadeau(p_id uuid, p_action text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.bons_cadeaux;
begin
  if not prive.est_admin() then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  select * into v from public.bons_cadeaux where id = p_id for update;
  if not found then
    raise exception 'Bon introuvable.' using errcode = 'PN067';
  end if;
  if p_action = 'payer' then
    update public.bons_cadeaux set paye_le = coalesce(paye_le, now()) where id = p_id and annule_le is null;
    perform prive.mettre_a_jour_bons();
  elsif p_action = 'annuler' then
    update public.bons_cadeaux set annule_le = now(), mouvement_id = null where id = p_id and annule_le is null;
    if v.mouvement_id is not null then
      delete from public.mouvements_compte where id = v.mouvement_id;
    end if;
  else
    raise exception 'Action inconnue.' using errcode = 'PN010';
  end if;
end;
$$;

-- Enveloppes publiques (SECURITY INVOKER)
create function public.offrir_bon_cadeau(p_montant_centimes integer, p_pour text, p_message text default null)
returns jsonb language plpgsql volatile security invoker set search_path = ''
as $$ begin return prive.offrir_bon_cadeau(p_montant_centimes, p_pour, p_message); end; $$;

create function public.utiliser_bon_cadeau(p_code text, p_client_id uuid default null)
returns jsonb language plpgsql volatile security invoker set search_path = ''
as $$ begin return prive.utiliser_bon_cadeau(p_code, p_client_id); end; $$;

create function public.creer_bon_cadeau_equipe(p_montant_centimes integer, p_pour text default null, p_note text default null)
returns text language plpgsql volatile security invoker set search_path = ''
as $$ begin return prive.creer_bon_cadeau_equipe(p_montant_centimes, p_pour, p_note); end; $$;

create function public.changer_bon_cadeau(p_id uuid, p_action text)
returns void language plpgsql volatile security invoker set search_path = ''
as $$ begin perform prive.changer_bon_cadeau(p_id, p_action); end; $$;

-- -----------------------------------------------------------------------------
-- Droits
-- -----------------------------------------------------------------------------
revoke execute on function
  prive.nouveau_code_bon(),
  prive.normaliser_code_bon(text),
  prive.libelle_ligne_bon(text, integer),
  prive.mettre_a_jour_bons(),
  prive.bons_apres_changement(),
  prive.offrir_bon_cadeau(integer, text, text),
  prive.utiliser_bon_cadeau(text, uuid),
  prive.creer_bon_cadeau_equipe(integer, text, text),
  prive.changer_bon_cadeau(uuid, text)
from public, anon, authenticated;

grant execute on function
  prive.offrir_bon_cadeau(integer, text, text),
  prive.utiliser_bon_cadeau(text, uuid),
  prive.creer_bon_cadeau_equipe(integer, text, text),
  prive.changer_bon_cadeau(uuid, text)
to authenticated;

revoke execute on function
  public.offrir_bon_cadeau(integer, text, text),
  public.utiliser_bon_cadeau(text, uuid),
  public.creer_bon_cadeau_equipe(integer, text, text),
  public.changer_bon_cadeau(uuid, text)
from public, anon;

grant execute on function
  public.offrir_bon_cadeau(integer, text, text),
  public.utiliser_bon_cadeau(text, uuid),
  public.creer_bon_cadeau_equipe(integer, text, text),
  public.changer_bon_cadeau(uuid, text)
to authenticated;
