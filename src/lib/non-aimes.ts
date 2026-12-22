import "server-only";
import { aujourdhui, ajouterJours } from "@/lib/domaine/dates";
import { produitsDesCompositions } from "@/lib/domaine/non-aimes";
import { clientSupabase } from "@/lib/supabase/serveur";

/** Produits passés dans les paniers depuis un an : la liste proposée pour « Ce que je n'aime pas ». */
export async function lireProduitsDesPaniers(): Promise<string[]> {
  const supabase = await clientSupabase();
  const { data, error } = await supabase
    .from("compositions")
    .select("contenu")
    .gte("semaine", ajouterJours(aujourdhui(), -366));
  if (error) throw new Error(error.message);
  return produitsDesCompositions((data ?? []).map((c) => c.contenu));
}
