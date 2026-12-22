-- « Ce que je n'aime pas » : produits que le client ne veut pas dans son panier.
-- Rempli par le client (espace client) ou par l'équipe (fiche client) ; affiché en rouge à l'équipe.

-- Liste nettoyée : espaces en trop retirés, vides et doublons (sans tenir compte de la casse) enlevés,
-- au plus 30 produits de 40 caractères.
create function prive.normaliser_non_aimes(p_liste text[])
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_resultat text[] := '{}';
  v_vus text[] := '{}';
  v_brut text;
  v_produit text;
begin
  foreach v_brut in array coalesce(p_liste, '{}') loop
    v_produit := btrim(regexp_replace(coalesce(v_brut, ''), '\s+', ' ', 'g'));
    continue when v_produit = '' or lower(v_produit) = any (v_vus);
    if length(v_produit) > 40 then
      raise exception '« % » est trop long (40 caractères au plus).', left(v_produit, 40) using errcode = 'PN058';
    end if;
    v_resultat := v_resultat || v_produit;
    v_vus := v_vus || lower(v_produit);
  end loop;
  if cardinality(v_resultat) > 30 then
    raise exception 'Pas plus de 30 produits dans la liste.' using errcode = 'PN058';
  end if;
  return v_resultat;
end;
$$;

revoke execute on function prive.normaliser_non_aimes(text[]) from public, anon;
-- Appelée par le déclencheur avec les droits de celui qui modifie la fiche (équipe ou client)
grant execute on function prive.normaliser_non_aimes(text[]) to authenticated;

alter table public.clients
  add column non_aimes text[] not null default '{}' check (cardinality(non_aimes) <= 30);

comment on column public.clients.non_aimes is
  'Produits que le client ne veut pas dans son panier (« Ce que je n''aime pas »).';

create function prive.clients_normaliser_non_aimes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.non_aimes := prive.normaliser_non_aimes(new.non_aimes);
  return new;
end;
$$;

revoke execute on function prive.clients_normaliser_non_aimes() from public, anon, authenticated;

create trigger clients_normaliser_non_aimes
  before insert or update of non_aimes on public.clients
  for each row execute function prive.clients_normaliser_non_aimes();

-- Le client change sa propre liste
create function prive.changer_mes_non_aimes(p_liste text[])
returns text[]
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_client uuid;
  v_liste text[];
begin
  if v_uid is null then
    raise exception 'Connexion nécessaire.' using errcode = '42501';
  end if;
  select client_id into v_client from public.comptes_clients where user_id = v_uid;
  if v_client is null then
    raise exception 'Votre compte n''est pas encore relié à une fiche client.' using errcode = 'PN059';
  end if;
  update public.clients set non_aimes = coalesce(p_liste, '{}') where id = v_client
  returning non_aimes into v_liste;
  return v_liste;
end;
$$;

revoke execute on function prive.changer_mes_non_aimes(text[]) from public, anon;
grant execute on function prive.changer_mes_non_aimes(text[]) to authenticated;

create function public.changer_mes_non_aimes(p_liste text[])
returns text[] language plpgsql volatile security invoker set search_path = ''
as $$ begin return prive.changer_mes_non_aimes(p_liste); end; $$;

revoke execute on function public.changer_mes_non_aimes(text[]) from public, anon;
grant execute on function public.changer_mes_non_aimes(text[]) to authenticated;
