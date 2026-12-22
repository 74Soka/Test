import "server-only";
import { aujourdhui, type DateIso } from "@/lib/domaine/dates";
import { dateDansLaSemaine } from "@/lib/domaine/habituelle";
import { clientSupabase } from "@/lib/supabase/serveur";

/**
 * Commande habituelle d'un client, lue avec la session courante (le client ne voit que la sienne,
 * l'administrateur toutes). Null si le client n'en a jamais eu.
 */
export async function lireCommandeHabituelle(clientId: string) {
  const supabase = await clientSupabase();
  const [h, lignes, absences, client, semaine] = await Promise.all([
    supabase.from("commandes_habituelles").select("actif, derniere_erreur").eq("client_id", clientId).maybeSingle(),
    supabase
      .from("lignes_habituelles")
      .select("article_id, quantite, article:articles(nom, categorie, prix_centimes, actif)")
      .eq("client_id", clientId),
    supabase
      .from("absences_habituelles")
      .select("id, du, au")
      .eq("client_id", clientId)
      .gte("au", aujourdhui())
      .order("du"),
    supabase.from("clients").select("secteur:secteurs(jour)").eq("id", clientId).maybeSingle(),
    supabase.rpc("semaine_habituelle_suivante"),
  ]);
  for (const r of [h, lignes, absences, client, semaine]) if (r.error) throw new Error(r.error.message);
  const jour = client.data?.secteur?.jour ?? null;
  const prochaineDate: DateIso | null = semaine.data && jour ? dateDansLaSemaine(semaine.data, jour) : null;
  // Commande déjà passée (par le client ou l'équipe) ce jour-là : le robot n'y touchera pas
  let dejaCommandee = false;
  if (prochaineDate) {
    const r = await supabase
      .from("commandes")
      .select("id")
      .eq("client_id", clientId)
      .eq("date_livraison", prochaineDate)
      .neq("statut", "annulee")
      .limit(1);
    if (r.error) throw new Error(r.error.message);
    dejaCommandee = r.data.length > 0;
  }
  if (!h.data) return { existe: false as const, prochaineDate, dejaCommandee };
  return {
    existe: true as const,
    actif: h.data.actif,
    derniereErreur: h.data.derniere_erreur,
    lignes: (lignes.data ?? []).map((l) => ({
      article_id: l.article_id,
      quantite: l.quantite,
      nom: l.article?.nom ?? "",
      categorie: l.article?.categorie ?? "supplement",
      prixCentimes: l.article?.prix_centimes ?? 0,
      actif: l.article?.actif ?? false,
    })),
    absences: absences.data ?? [],
    /** Date du prochain panier qui sera créé automatiquement (dimanche 18 h) */
    prochaineDate,
    dejaCommandee,
  };
}
export type CommandeHabituelle = Awaited<ReturnType<typeof lireCommandeHabituelle>>;

/** Suppléments proposés en remplacement, sans réponse, sur des commandes encore à livrer. */
export async function lireRemplacementsEnAttente(clientId: string) {
  const supabase = await clientSupabase();
  const commandes = await supabase
    .from("commandes")
    .select("id, date_livraison")
    .eq("client_id", clientId)
    .eq("statut", "a_livrer")
    .gte("date_livraison", aujourdhui());
  if (commandes.error) throw new Error(commandes.error.message);
  if (!commandes.data.length) return [];
  const dates = new Map(commandes.data.map((c) => [c.id, c.date_livraison]));
  const { data, error } = await supabase
    .from("remplacements_proposes")
    .select("id, commande_id, retire_libelle, article:articles(nom, prix_centimes)")
    .is("reponse", null)
    .in("commande_id", [...dates.keys()]);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id,
    retire: r.retire_libelle,
    propose: r.article?.nom ?? "",
    prixCentimes: r.article?.prix_centimes ?? 0,
    dateLivraison: dates.get(r.commande_id) ?? "",
  }));
}
export type RemplacementPropose = Awaited<ReturnType<typeof lireRemplacementsEnAttente>>[number];
