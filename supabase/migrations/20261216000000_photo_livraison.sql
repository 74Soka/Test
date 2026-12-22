-- Photo du panier déposé : après « Livré » (client absent, pas « Livré et payé »), le livreur peut
-- photographier le panier devant la porte. Le client la reçoit avec la notification et la retrouve dans
-- son espace. Effacée au bout de 30 jours.
--
-- L'image (JPEG réduit par le téléphone, ~150 Ko) est rangée dans la base. Elle se lit seulement par un
-- lien secret (clé aléatoire par photo) : le téléphone du client l'affiche sans être connecté (notification).

create table public.photos_livraison (
  commande_id uuid primary key references public.commandes (id) on delete cascade,
  image bytea not null check (octet_length(image) between 1 and 700000),
  type_mime text not null check (type_mime in ('image/jpeg', 'image/webp')),
  cle text not null default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  prise_par uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index photos_livraison_created_idx on public.photos_livraison (created_at);

comment on table public.photos_livraison is
  'Photo du panier déposé (après « Livré »), lue par lien secret ; effacée après 30 jours.';

-- Lecture : l'équipe voit tout ; le client ses commandes. L'image elle-même ne se lit que par
-- prive.lire_photo_livraison (droits par colonne).
alter table public.photos_livraison enable row level security;

create policy photos_livraison_lecture on public.photos_livraison
  for select to authenticated
  using (
    (select prive.est_equipe())
    or commande_id in (select c.id from public.commandes c where c.client_id = (select prive.mon_client_id()))
  );

revoke all on table public.photos_livraison from anon, authenticated;
grant select (commande_id, cle, created_at) on table public.photos_livraison to authenticated;

-- Le livreur (ou l'administrateur) envoie la photo d'une commande notée « Livré » (non payée).
-- Une nouvelle photo remplace la précédente. Renvoie la clé du lien.
create function prive.enregistrer_photo_livraison(p_commande_id uuid, p_image_base64 text, p_type text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_co public.commandes;
  v_image bytea;
  v_cle text;
begin
  if not prive.est_equipe() then
    raise exception 'Accès refusé.' using errcode = '42501';
  end if;
  select * into v_co from public.commandes where id = p_commande_id;
  if not found then
    raise exception 'Commande introuvable.' using errcode = 'PN006';
  end if;
  if v_co.statut <> 'livree' or v_co.payee is distinct from false then
    raise exception 'La photo se prend après « Livré » (client absent).' using errcode = 'PN063';
  end if;
  if p_type is null or p_type not in ('image/jpeg', 'image/webp') then
    raise exception 'Photo illisible : reprenez-la.' using errcode = 'PN064';
  end if;
  begin
    v_image := decode(p_image_base64, 'base64');
  exception when others then
    raise exception 'Photo illisible : reprenez-la.' using errcode = 'PN064';
  end;
  if v_image is null or octet_length(v_image) = 0 or octet_length(v_image) > 700000 then
    raise exception 'Photo trop lourde : reprenez-la.' using errcode = 'PN064';
  end if;

  insert into public.photos_livraison (commande_id, image, type_mime)
  values (p_commande_id, v_image, p_type)
  on conflict (commande_id) do update
    set image = excluded.image, type_mime = excluded.type_mime, prise_par = auth.uid(), created_at = now(),
        cle = excluded.cle
  returning cle into v_cle;
  return v_cle;
end;
$$;

-- Lecture par le lien secret (sans connexion : notification sur le téléphone du client)
create function prive.lire_photo_livraison(p_commande_id uuid, p_cle text)
returns table (image_base64 text, type_mime text)
language sql
stable
security definer
set search_path = ''
as $$
  select encode(p.image, 'base64'), p.type_mime
  from public.photos_livraison p
  where p.commande_id = p_commande_id and p.cle = p_cle and p.created_at > now() - interval '30 days';
$$;

-- Ménage quotidien : photos de plus de 30 jours
create function prive.effacer_vieilles_photos()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v integer;
begin
  delete from public.photos_livraison where created_at < now() - interval '30 days';
  get diagnostics v = row_count;
  return v;
end;
$$;

create function public.enregistrer_photo_livraison(p_commande_id uuid, p_image_base64 text, p_type text)
returns text language plpgsql volatile security invoker set search_path = ''
as $$ begin return prive.enregistrer_photo_livraison(p_commande_id, p_image_base64, p_type); end; $$;

create function public.lire_photo_livraison(p_commande_id uuid, p_cle text)
returns table (image_base64 text, type_mime text)
language sql stable security invoker set search_path = ''
as $$ select * from prive.lire_photo_livraison(p_commande_id, p_cle); $$;

revoke execute on function
  prive.enregistrer_photo_livraison(uuid, text, text),
  prive.lire_photo_livraison(uuid, text),
  prive.effacer_vieilles_photos()
from public, anon, authenticated;
grant execute on function prive.enregistrer_photo_livraison(uuid, text, text) to authenticated;
grant execute on function prive.lire_photo_livraison(uuid, text) to anon, authenticated;

revoke execute on function
  public.enregistrer_photo_livraison(uuid, text, text),
  public.lire_photo_livraison(uuid, text)
from public, anon;
grant execute on function public.enregistrer_photo_livraison(uuid, text, text) to authenticated;
grant execute on function public.lire_photo_livraison(uuid, text) to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('photos-livraison-menage', '17 3 * * *', 'select prive.effacer_vieilles_photos()');
  end if;
end;
$$;
