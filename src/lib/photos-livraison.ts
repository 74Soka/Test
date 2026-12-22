import "server-only";
import { cheminPhoto, JOURS_CONSERVATION_PHOTO } from "@/lib/domaine/photo";
import { clientSupabase } from "@/lib/supabase/serveur";

/**
 * Photos du panier déposé des commandes données (encore gardées), lues avec la session :
 * le client ne voit que les siennes, l'équipe toutes. commande → { lien, prise }.
 */
export async function lirePhotosLivraison(commandeIds: string[]): Promise<Map<string, { lien: string; prise: string }>> {
  if (!commandeIds.length) return new Map();
  const supabase = await clientSupabase();
  const depuis = new Date(Date.now() - JOURS_CONSERVATION_PHOTO * 86_400_000).toISOString();
  const { data, error } = await supabase
    .from("photos_livraison")
    .select("commande_id, cle, created_at")
    .in("commande_id", commandeIds)
    .gte("created_at", depuis);
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((p) => [p.commande_id, { lien: cheminPhoto(p.commande_id, p.cle), prise: p.created_at }]));
}

/** Photo la plus récente visible (le client : la sienne) prise depuis moins de `jours` jours. */
export async function lirePhotoRecente(jours = 3): Promise<{ lien: string; prise: string } | null> {
  const supabase = await clientSupabase();
  const { data, error } = await supabase
    .from("photos_livraison")
    .select("commande_id, cle, created_at")
    .gte("created_at", new Date(Date.now() - jours * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  const p = data?.[0];
  return p ? { lien: cheminPhoto(p.commande_id, p.cle), prise: p.created_at } : null;
}
