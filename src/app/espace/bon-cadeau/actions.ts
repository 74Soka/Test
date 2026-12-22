"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { utilisateurCourant } from "@/lib/auth";
import { MONTANT_MAX_BON, MONTANT_MIN_BON } from "@/lib/domaine/bons-cadeaux";
import { messageErreur } from "@/lib/erreurs";
import { clientSupabase } from "@/lib/supabase/serveur";

export type ResultatOffrir =
  | { ok: true; code: string; dateLivraison: string }
  | { ok: false; erreur: string };

/** Le client offre un bon : ajouté à sa commande à venir, code donné tout de suite. */
export async function offrirBon(montantCentimes: number, pour: string, message: string): Promise<ResultatOffrir> {
  if (!(await utilisateurCourant())) return { ok: false, erreur: "Connexion nécessaire." };
  const v = z
    .object({
      montant: z.number().int().min(MONTANT_MIN_BON).max(MONTANT_MAX_BON).multipleOf(100),
      pour: z.string().trim().min(1, "Indiquez pour qui est le bon.").max(60),
      message: z.string().trim().max(200),
    })
    .safeParse({ montant: montantCentimes, pour, message });
  if (!v.success) return { ok: false, erreur: v.error.issues[0]?.message ?? "Vérifiez le montant (10 € à 500 €)." };
  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("offrir_bon_cadeau", {
    p_montant_centimes: v.data.montant,
    p_pour: v.data.pour,
    p_message: v.data.message,
  });
  if (error) return { ok: false, erreur: messageErreur(error) };
  const r = z.object({ code: z.string(), date_livraison: z.string() }).safeParse(data);
  if (!r.success) return { ok: false, erreur: "Bon non créé." };
  revalidatePath("/espace", "layout");
  return { ok: true, code: r.data.code, dateLivraison: r.data.date_livraison };
}

export type ResultatUtiliser =
  | { ok: true; montantCentimes: number; credite: boolean }
  | { ok: false; erreur: string };

/** Le bénéficiaire (clientId absent) ou l'équipe (clientId de la fiche) utilise un code. */
export async function utiliserBon(code: string, clientId: string | null = null): Promise<ResultatUtiliser> {
  if (!(await utilisateurCourant())) return { ok: false, erreur: "Connexion nécessaire." };
  const c = z.string().trim().min(8).max(20).safeParse(code);
  if (!c.success) return { ok: false, erreur: "Saisissez le code reçu (8 lettres et chiffres)." };
  if (clientId !== null && !z.uuid().safeParse(clientId).success) return { ok: false, erreur: "Client inconnu." };
  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("utiliser_bon_cadeau", {
    p_code: c.data,
    ...(clientId ? { p_client_id: clientId } : {}),
  });
  if (error) return { ok: false, erreur: messageErreur(error) };
  const r = z.object({ montant_centimes: z.number(), credite: z.boolean() }).safeParse(data);
  if (!r.success) return { ok: false, erreur: "Bon non enregistré." };
  revalidatePath("/", "layout");
  return { ok: true, montantCentimes: r.data.montant_centimes, credite: r.data.credite };
}
