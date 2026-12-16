-- =============================================================================
-- Article mis en avant (ex. le coffret de Noël) : affiché en tête des
-- suppléments dans les formulaires de commande, légèrement surligné en rouge.
-- Réglages → Catalogue → l'article → « Mettre en avant ».
-- =============================================================================

alter table public.articles
  add column mis_en_avant boolean not null default false;

comment on column public.articles.mis_en_avant is
  'Supplément mis en avant : en tête des suppléments dans les commandes, surligné en rouge.';
