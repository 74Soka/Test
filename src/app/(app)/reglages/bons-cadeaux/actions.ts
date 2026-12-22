"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerAdmin } from "@/lib/auth";
import { MONTANT_MAX_BON, MONTANT_MIN_BON } from "@/lib/domaine/bons-cadeaux";
import { messageErreur, type Resultat } from "@/lib/erreurs";
import { clientSupabase } from "@/lib/supabase/serveur";

/** L'équipe crée un bon déjà payé (vendu au marché, geste commercial). Renvoie le code. */
export async function creerBonEquipe(
  montantCentimes: number,
  pour: string,
  note: string,
): Promise<{ ok: true; code: string } | { ok: false; erreur: string }> {
  await exigerAdmin();
  const v = z
    .object({
      montant: z.number().int().min(MONTANT_MIN_BON).max(MONTANT_MAX_BON),
      pour: z.string().trim().max(60),
      note: z.string().trim().max(200),
    })
    .safeParse({ montant: montantCentimes, pour, note });
  if (!v.success) return { ok: false, erreur: "Vérifiez le montant (10 € à 500 €)." };
  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("creer_bon_cadeau_equipe", {
    p_montant_centimes: v.data.montant,
    p_pour: v.data.pour,
    p_note: v.data.note,
  });
  if (error || !data) return { ok: false, erreur: error ? messageErreur(error) : "Bon non créé." };
  revalidatePath("/reglages/bons-cadeaux");
  return { ok: true, code: data };
}

/** Bon réglé à part (« payer ») ou annulé (l'avoir déjà donné est repris). */
export async function changerBon(id: string, action: "payer" | "annuler"): Promise<Resultat> {
  await exigerAdmin();
  if (!z.uuid().safeParse(id).success || !["payer", "annuler"].includes(action)) {
    return { ok: false, erreur: "Bon introuvable." };
  }
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("changer_bon_cadeau", { p_id: id, p_action: action });
  if (error) return { ok: false, erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}
