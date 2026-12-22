"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { utilisateurCourant } from "@/lib/auth";
import { estDateIso } from "@/lib/domaine/dates";
import { messageErreur, type Resultat } from "@/lib/erreurs";
import { clientSupabase } from "@/lib/supabase/serveur";

/**
 * Commande habituelle : appelée par le client (clientId absent = sa propre fiche) ou par
 * l'administrateur (clientId de la fiche). La base vérifie qui a le droit.
 */

const schemaLignes = z
  .array(z.object({ article_id: z.uuid(), quantite: z.number().int().min(1).max(99) }))
  .max(50);
const idFacultatif = z.uuid().nullable();

async function connecte() {
  const u = await utilisateurCourant();
  if (!u) throw new Error("Connexion nécessaire.");
}

function rafraichir(clientId: string | null) {
  revalidatePath("/espace", "layout");
  if (clientId) revalidatePath(`/clients/${clientId}`, "layout");
}

export async function enregistrerHabituelle(clientId: string | null, lignes: { article_id: string; quantite: number }[]): Promise<Resultat> {
  await connecte();
  const l = schemaLignes.safeParse(lignes.filter((x) => x.quantite > 0));
  const id = idFacultatif.safeParse(clientId);
  if (!l.success || !id.success) return { ok: false, erreur: "Le contenu de la commande est invalide." };
  if (l.data.length === 0) return { ok: false, erreur: "Choisissez au moins un panier, ou 30 € de suppléments." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("enregistrer_commande_habituelle", {
    p_lignes: l.data,
    ...(id.data ? { p_client_id: id.data } : {}),
  });
  if (error) return { ok: false, erreur: messageErreur(error) };
  rafraichir(id.data);
  return { ok: true };
}

export async function arreterHabituelle(clientId: string | null): Promise<Resultat> {
  await connecte();
  const id = idFacultatif.safeParse(clientId);
  if (!id.success) return { ok: false, erreur: "Client invalide." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("arreter_commande_habituelle", id.data ? { p_client_id: id.data } : {});
  if (error) return { ok: false, erreur: messageErreur(error) };
  rafraichir(id.data);
  return { ok: true };
}

export type ResultatAbsence = { ok: true; annulees: number; closes: number } | { ok: false; erreur: string };

export async function noterAbsence(clientId: string | null, du: string, au: string): Promise<ResultatAbsence> {
  await connecte();
  const id = idFacultatif.safeParse(clientId);
  if (!id.success || !estDateIso(du) || !estDateIso(au)) {
    return { ok: false, erreur: "Vérifiez les dates." };
  }
  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("noter_absence_habituelle", {
    p_du: du,
    p_au: au,
    ...(id.data ? { p_client_id: id.data } : {}),
  });
  if (error) return { ok: false, erreur: messageErreur(error) };
  rafraichir(id.data);
  const r = z.object({ annulees: z.number(), closes: z.number() }).safeParse(data);
  return { ok: true, annulees: r.success ? r.data.annulees : 0, closes: r.success ? r.data.closes : 0 };
}

export async function supprimerAbsence(clientId: string | null, absenceId: string): Promise<Resultat> {
  await connecte();
  if (!z.uuid().safeParse(absenceId).success) return { ok: false, erreur: "Absence introuvable." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("supprimer_absence_habituelle", { p_absence_id: absenceId });
  if (error) return { ok: false, erreur: messageErreur(error) };
  rafraichir(clientId);
  return { ok: true };
}

export async function repondreRemplacement(id: string, accepte: boolean): Promise<Resultat> {
  await connecte();
  if (!z.uuid().safeParse(id).success) return { ok: false, erreur: "Proposition introuvable." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("repondre_remplacement", { p_id: id, p_accepte: accepte === true });
  if (error) return { ok: false, erreur: messageErreur(error) };
  revalidatePath("/espace", "layout");
  return { ok: true };
}
