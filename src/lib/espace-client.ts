import "server-only";
import { z } from "zod";
import { clientSupabase } from "@/lib/supabase/serveur";
import type { DateIso } from "@/lib/domaine/dates";

/**
 * Lectures de l'espace client, avec la session du client : la RLS ne lui
 * montre que ses propres données (et le catalogue actif).
 */

type Reponse = { data: unknown; error: { message: string } | null };

function verifier<R extends Reponse>(resultat: R): NonNullable<R["data"]> {
  if (resultat.error) throw new Error(resultat.error.message);
  return resultat.data as NonNullable<R["data"]>;
}

function verifierOuNull<R extends Reponse>(resultat: R): R["data"] | null {
  if (resultat.error) throw new Error(resultat.error.message);
  return resultat.data;
}

/** Articles proposés (actifs), paniers d'abord. */
export async function lireCatalogue() {
  const supabase = await clientSupabase();
  return verifier(
    await supabase
      .from("articles")
      .select("id, nom, categorie, prix_centimes, ordre, actif, mis_en_avant, image, hors_recompenses")
      .eq("actif", true)
      .order("categorie")
      .order("ordre")
      .order("nom"),
  );
}
export type ArticleCatalogue = Awaited<ReturnType<typeof lireCatalogue>>[number];

/**
 * Composition des paniers pour la semaine du lundi donné ; à défaut (pas
 * encore saisie), la plus proche à venir.
 */
export async function lireComposition(lundi: DateIso) {
  const supabase = await clientSupabase();
  const lignes = verifier(
    await supabase
      .from("compositions")
      .select("semaine, article_id, contenu")
      .gte("semaine", lundi)
      .order("semaine")
      .limit(20),
  );
  const semaine = lignes[0]?.semaine;
  return {
    semaine: semaine ?? null,
    exacte: semaine === lundi,
    contenus: Object.fromEntries(lignes.filter((l) => l.semaine === semaine).map((l) => [l.article_id, l.contenu])),
  };
}

/** Recettes visibles par le client (passées et semaine affichée), la plus récente d'abord, la salée avant la
 * sucrée, avec les paniers de chaque semaine pour repérer les ingrédients « dans le panier ». */
export async function lireRecettesClient() {
  const supabase = await clientSupabase();
  const recettes = verifier(
    await supabase
      .from("recettes")
      .select("semaine, sorte, titre, infos, ingredients, etapes, astuce")
      .order("semaine", { ascending: false })
      .order("sorte")
      .limit(400),
  );
  const semaines = [...new Set(recettes.map((r) => r.semaine))];
  const compositions = semaines.length
    ? verifier(
        await supabase
          .from("compositions")
          .select("semaine, contenu, article:articles(nom, prix_centimes)")
          .in("semaine", semaines),
      )
    : [];
  return recettes.map((r) => ({
    ...r,
    sorte: r.sorte === "sucree" ? ("sucree" as const) : ("salee" as const),
    paniers: compositions
      .filter((c) => c.semaine === r.semaine && c.article)
      .map((c, i) => ({ id: String(i), nom: c.article!.nom, prix_centimes: c.article!.prix_centimes, contenu: c.contenu })),
  }));
}
export type RecetteClient = Awaited<ReturnType<typeof lireRecettesClient>>[number];

/** Contenu des paniers pour plusieurs semaines : semaine (lundi) → article → contenu. */
export async function lireCompositionsSemaines(lundis: DateIso[]) {
  const resultat = new Map<string, Record<string, string>>();
  const uniques = [...new Set(lundis)];
  if (uniques.length === 0) return resultat;
  const supabase = await clientSupabase();
  const lignes = verifier(
    await supabase.from("compositions").select("semaine, article_id, contenu").in("semaine", uniques),
  );
  for (const l of lignes) {
    resultat.set(l.semaine, { ...(resultat.get(l.semaine) ?? {}), [l.article_id]: l.contenu });
  }
  return resultat;
}

const CHAMPS_COMMANDE = `id, date_livraison, statut, livree_le, notes, source, automatique,
  lignes:lignes_commande(article_id, libelle, categorie, quantite, prix_unitaire_centimes),
  recompenses:recompenses_utilisees(id, recompense_id, nom, cout_tampons, type, cadeaux(article_id, libelle, categorie, quantite))` as const;

export async function lireCommandeClient(id: string) {
  const supabase = await clientSupabase();
  return verifierOuNull(await supabase.from("commandes").select(CHAMPS_COMMANDE).eq("id", id).maybeSingle());
}
export type CommandeClient = NonNullable<Awaited<ReturnType<typeof lireCommandeClient>>>;

export async function listerMesCommandes() {
  const supabase = await clientSupabase();
  return verifier(
    await supabase.from("commandes").select(CHAMPS_COMMANDE).order("date_livraison", { ascending: false }).limit(60),
  );
}

const schemaFidelite = z.object({
  solde: z.number(),
  tampons_gagnes: z.number(),
  tampons_utilises: z.number(),
  niveau: z.enum(["standard", "vip", "ultra"]),
  filleuls_comptes: z.number(),
  confitures_dues: z.number(),
  filleuls: z.array(z.object({ prenom: z.string(), initiale: z.string(), livre: z.boolean() })),
});
export type MaFidelite = z.infer<typeof schemaFidelite>;

export async function lireMaFidelite(): Promise<MaFidelite> {
  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("ma_fidelite");
  if (error) throw new Error(error.message);
  return schemaFidelite.parse(data);
}

export async function lireMesTampons() {
  const supabase = await clientSupabase();
  return verifier(
    await supabase
      .from("tampons")
      .select("id, quantite, motif, note, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
  );
}

export async function lireMaFiche(clientId: string) {
  const supabase = await clientSupabase();
  return verifierOuNull(
    await supabase
      .from("clients")
      .select("id, nom, prenom, email, telephone, adresse, complement_adresse, code_postal, commune, notes_livraison, code_parrainage, consentement_sms, consentement_sms_le, non_aimes")
      .eq("id", clientId)
      .maybeSingle(),
  );
}

export async function lireMonInscription() {
  const supabase = await clientSupabase();
  return verifierOuNull(await supabase.from("inscriptions").select("*").maybeSingle());
}

export async function lireRecompensesProposees() {
  const supabase = await clientSupabase();
  return verifier(
    await supabase
      .from("recompenses")
      .select("id, nom, description, cout_tampons, niveau, article_id, actif, type, nb_offerts")
      .eq("actif", true)
      .order("ordre")
      .order("cout_tampons"),
  );
}
export type RecompenseProposeeClient = Awaited<ReturnType<typeof lireRecompensesProposees>>[number];

export async function lireReglesFidelite() {
  const supabase = await clientSupabase();
  return verifierOuNull(
    await supabase
      .from("parametres_fidelite")
      .select("filleuls_vip, filleuls_ultra, filleuls_livres_seulement, tampons_parrainage, tampons_parrain_par_commande, parrainage_cadeaux_debut")
      .maybeSingle(),
  );
}

/** Avis du client sur ses commandes (par commande). */
export async function lireMesAvis(commandeIds: string[]) {
  if (!commandeIds.length) return new Map<string, { note: number | null; commentaire: string | null }>();
  const supabase = await clientSupabase();
  const lignes = verifier(
    await supabase.from("avis_livraison").select("commande_id, note, commentaire").in("commande_id", commandeIds),
  );
  return new Map(lignes.map((l) => [l.commande_id, { note: l.note, commentaire: l.commentaire }]));
}

/** Dernière commande livrée depuis moins de 7 jours et sans avis (pour inviter à en donner un). */
export async function livraisonSansAvis() {
  const supabase = await clientSupabase();
  const derniere = verifierOuNull(
    await supabase
      .from("commandes")
      .select("id, date_livraison, livree_le")
      .eq("statut", "livree")
      .order("livree_le", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  if (!derniere?.livree_le || Date.now() - Date.parse(derniere.livree_le) > 7 * 24 * 3600 * 1000) return null;
  const avis = await lireMesAvis([derniere.id]);
  return avis.has(derniere.id) ? null : derniere;
}

/** Ce que le client doit (+) ou son avoir (−), en centimes. */
export async function lireMonSolde(): Promise<number> {
  const supabase = await clientSupabase();
  const { data, error } = await supabase.from("soldes_clients").select("solde_centimes").maybeSingle();
  if (error) throw new Error(error.message);
  return data?.solde_centimes ?? 0;
}

/** Compte du client : solde (+ dû, − avoir) et derniers mouvements (livraisons, paiements, corrections). */
export async function lireMonCompte() {
  const supabase = await clientSupabase();
  const { data, error } = await supabase
    .from("mouvements_compte")
    .select("id, montant_centimes, motif, mode_paiement, created_at, commande:commandes(date_livraison)")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const mouvements = data ?? [];
  return { solde: mouvements.reduce((t, m) => t + m.montant_centimes, 0), mouvements: mouvements.slice(0, 10) };
}
