-- Avis Google : lien de la fiche Google Business Profile (« Demander des avis »).
-- Proposé au client qui donne 4 ou 5 étoiles après une livraison ; vide = rien n'est proposé.
alter table public.parametres_commandes
  add column lien_avis_google text
    check (length(lien_avis_google) <= 300 and lien_avis_google ~ '^https://[^\s]+$');
