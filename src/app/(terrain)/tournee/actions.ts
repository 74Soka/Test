"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigerEquipe } from "@/lib/auth";
import { listerCommandesDuJour, lireSecteur } from "@/lib/donnees";
import { estDateIso } from "@/lib/domaine/dates";
import { messageErreur, type Resultat } from "@/lib/erreurs";
import { clientSupabase } from "@/lib/supabase/serveur";
import { apresLivraison, FRAICHEUR_MAX_MS, notifierClient, prevenirDepart } from "@/lib/notifications";
import { messagePhoto } from "@/lib/notifications/messages";
import { cheminPhoto, POIDS_MAX_PHOTO } from "@/lib/domaine/photo";
import { origineDuSite } from "@/lib/site";
import { optimiserTournee as optimiser } from "@/lib/tournees";
import { secteurDeLivraison } from "@/lib/domaine/secteurs";

export type ResultatOptimisationTournee =
  | {
      ok: true;
      ordre: string[];
      distanceMetres?: number;
      dureeSecondes?: number;
      methode: string;
      optimal?: boolean;
      avertissement?: string;
    }
  | { ok: false; erreur: string };

/**
 * Calcule l'ordre de passage : les arrêts déjà livrés restent en tête, les
 * autres sont optimisés depuis le dernier arrêt livré (ou le point de départ).
 */
export async function optimiserTournee(date: string, secteurId: string): Promise<ResultatOptimisationTournee> {
  await exigerEquipe();
  if (!estDateIso(date) || !z.uuid().safeParse(secteurId).success) return { ok: false, erreur: "Tournée inconnue." };

  const [secteur, commandes] = await Promise.all([lireSecteur(secteurId), listerCommandesDuJour(date)]);
  const duSecteur = commandes.filter((c) => secteurDeLivraison(c) === secteurId);
  const livrees = duSecteur.filter((c) => c.statut === "livree");
  const aLivrer = duSecteur.filter((c) => c.statut !== "livree" && c.client.lat !== null && c.client.lng !== null);
  const sansPosition = duSecteur.filter((c) => c.statut !== "livree" && (c.client.lat === null || c.client.lng === null));

  const dernier = livrees[livrees.length - 1]?.client;
  const depart =
    dernier && dernier.lat !== null && dernier.lng !== null
      ? { lat: dernier.lat, lng: dernier.lng }
      : { lat: secteur.depart_lat, lng: secteur.depart_lng };

  const resultat = await optimiser(
    depart,
    aLivrer.map((c) => ({ id: c.id, position: { lat: c.client.lat as number, lng: c.client.lng as number } })),
  );
  const ordre = [...livrees.map((c) => c.id), ...resultat.ordre, ...sansPosition.map((c) => c.id)];

  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("enregistrer_ordre_tournee", { p_commandes: ordre });
  if (error) return { ok: false, erreur: messageErreur(error) };

  revalidatePath("/tournee");
  return {
    ok: true,
    ordre,
    distanceMetres: resultat.distanceMetres,
    dureeSecondes: resultat.dureeSecondes,
    methode: resultat.methode,
    optimal: resultat.optimal,
    avertissement: resultat.avertissement,
  };
}

export async function enregistrerOrdre(ordre: string[]): Promise<Resultat> {
  await exigerEquipe();
  const ids = z.array(z.uuid()).max(500).safeParse(ordre);
  if (!ids.success) return { ok: false, erreur: "Ordre invalide." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("enregistrer_ordre_tournee", { p_commandes: ids.data });
  if (error) return { ok: false, erreur: messageErreur(error) };
  revalidatePath("/tournee");
  return { ok: true };
}

export type ResultatDepart =
  | { ok: true; demarreeLe: string; clients: number; prevenus: number }
  | { ok: false; erreur: string };

/** Démarre la tournée : les clients qui ont activé les notifications reçoivent leur heure d'arrivée. */
export async function demarrerTournee(date: string, secteurId: string): Promise<ResultatDepart> {
  await exigerEquipe();
  if (!estDateIso(date) || !z.uuid().safeParse(secteurId).success) return { ok: false, erreur: "Tournée inconnue." };
  try {
    const r = await prevenirDepart(date, secteurId);
    revalidatePath("/tournee");
    return { ok: true, ...r };
  } catch (e) {
    console.error("Départ de tournée :", e);
    return { ok: false, erreur: "La tournée n'a pas pu être démarrée. Réessayez dans un instant." };
  }
}

/**
 * Livré (payé ou non) / pas livré. `horodatage` : heure de l'appui (envoyé plus tard si hors connexion).
 * Non payé : le montant s'ajoute au compte du client, à encaisser à la prochaine livraison.
 */
export async function marquerLivraison(
  commandeId: string,
  livree: boolean,
  horodatage?: string,
  payee = true,
  /**
   * « Livré et payé » : reçu en chèque et en espèces (centimes) ; absent = tout ce qui est dû est réglé.
   * L'ancienne forme (un montant, un mode) reste acceptée pour les appuis gardés dans le téléphone.
   */
  paiement?: { chequeCentimes: number; especesCentimes: number } | { montantCentimes: number; mode: "especes" | "cheque" | null },
): Promise<Resultat> {
  await exigerEquipe();
  if (!z.uuid().safeParse(commandeId).success) return { ok: false, erreur: "Commande inconnue." };
  const centimes = z.number().int().min(0).max(1_000_000);
  const saisie = z
    .union([
      z.object({ chequeCentimes: centimes, especesCentimes: centimes }),
      z
        .object({ montantCentimes: centimes, mode: z.enum(["especes", "cheque"]).nullable() })
        .transform((p) => ({
          chequeCentimes: p.mode === "cheque" ? p.montantCentimes : 0,
          especesCentimes: p.mode === "cheque" ? 0 : p.montantCentimes,
        })),
    ])
    .optional()
    .safeParse(paiement);
  if (!saisie.success) return { ok: false, erreur: "Montant reçu invalide." };
  const heure = horodatage && !Number.isNaN(Date.parse(horodatage)) ? new Date(horodatage).toISOString() : undefined;
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("marquer_livraison_paiements", {
    p_commande_id: commandeId,
    p_livree: livree,
    p_livree_le: heure,
    p_payee: payee,
    p_cheque_centimes: livree && payee ? saisie.data?.chequeCentimes : undefined,
    p_especes_centimes: livree && payee ? saisie.data?.especesCentimes : undefined,
  });
  if (error) return { ok: false, erreur: messageErreur(error) };

  // Merci au client livré ; le suivant est prévenu, sauf pour un appui ancien envoyé en différé
  if (livree) {
    const recent = !heure || Date.now() - Date.parse(heure) < FRAICHEUR_MAX_MS;
    await apresLivraison(commandeId, recent).catch((e: unknown) => console.error("Notifications après livraison :", e));
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Compléments à la livraison : ajoute (écart +) ou retire (écart −) un
 * supplément du catalogue sur une commande encore à livrer, au prix du catalogue.
 */
export async function modifierComplement(commandeId: string, articleId: string, ecart: number): Promise<Resultat> {
  await exigerEquipe();
  if (!z.uuid().safeParse(commandeId).success || !z.uuid().safeParse(articleId).success) {
    return { ok: false, erreur: "Supplément ou commande inconnus." };
  }
  if (!Number.isInteger(ecart) || ecart === 0 || Math.abs(ecart) > 99) return { ok: false, erreur: "Quantité invalide." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("modifier_complement", {
    p_commande_id: commandeId,
    p_article_id: articleId,
    p_ecart: ecart,
  });
  if (error) return { ok: false, erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Supplément panier vendu à la livraison : 20 € ou 30 € (écart + ajoute, − retire ce qui a été ajouté). */
export async function modifierSupplementPanier(commandeId: string, prixCentimes: number, ecart: number): Promise<Resultat> {
  await exigerEquipe();
  if (!z.uuid().safeParse(commandeId).success) return { ok: false, erreur: "Commande inconnue." };
  if (prixCentimes !== 2000 && prixCentimes !== 3000) return { ok: false, erreur: "Supplément panier : 20 € ou 30 €." };
  if (!Number.isInteger(ecart) || ecart === 0 || Math.abs(ecart) > 99) return { ok: false, erreur: "Quantité invalide." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("modifier_supplement_panier", {
    p_commande_id: commandeId,
    p_prix_centimes: prixCentimes,
    p_ecart: ecart,
  });
  if (error) return { ok: false, erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export type ResultatPhoto = { ok: true; lien: string; prevenus: number } | { ok: false; erreur: string };

/**
 * Photo du panier déposé, après « Livré » (client absent) : enregistrée, puis envoyée au client
 * avec une notification. `imageBase64` : JPEG réduit par le téléphone.
 */
export async function envoyerPhotoLivraison(commandeId: string, imageBase64: string): Promise<ResultatPhoto> {
  await exigerEquipe();
  if (!z.uuid().safeParse(commandeId).success) return { ok: false, erreur: "Commande inconnue." };
  if (typeof imageBase64 !== "string" || imageBase64.length < 100 || imageBase64.length > (POIDS_MAX_PHOTO * 4) / 3 + 4) {
    return { ok: false, erreur: "Photo trop lourde ou illisible : reprenez-la." };
  }
  const supabase = await clientSupabase();
  const { data: cle, error } = await supabase.rpc("enregistrer_photo_livraison", {
    p_commande_id: commandeId,
    p_image_base64: imageBase64,
    p_type: "image/jpeg",
  });
  if (error || !cle) return { ok: false, erreur: error ? messageErreur(error) : "Photo non enregistrée." };
  const lien = cheminPhoto(commandeId, cle);

  let prevenus = 0;
  try {
    const { data: co } = await supabase.from("commandes").select("client_id").eq("id", commandeId).maybeSingle();
    if (co) prevenus = await notifierClient(co.client_id, messagePhoto(`${await origineDuSite()}${lien}`));
  } catch (e) {
    console.error("Notification de la photo :", e);
  }
  revalidatePath("/", "layout");
  return { ok: true, lien, prevenus };
}
