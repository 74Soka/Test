"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exigerClient, exigerClientRelie } from "@/lib/auth";
import { codeComplet, formaterCode, normaliserCode } from "@/lib/domaine/parrainage";
import { normaliserTelephone } from "@/lib/domaine/telephone";
import { nomComplet } from "@/lib/domaine/texte";
import {
  alerteAvis,
  alerteInscription,
  emailCommandeClient,
  envoyerAlerte,
  envoyerAuClient,
  type EvenementCommande,
} from "@/lib/emails";
import { MONTANT_MAX_BON, MONTANT_MIN_BON } from "@/lib/domaine/bons-cadeaux";
import { formaterEcheance } from "@/lib/domaine/dates";
import { LONGUEUR_MAX_PRODUIT, MAX_NON_AIMES } from "@/lib/domaine/non-aimes";
import { TELEPHONE_COMMANDES } from "@/lib/paniers-publics";
import { messageErreur, type Resultat } from "@/lib/erreurs";
import { lireCommandeClient, lireMonSolde } from "@/lib/espace-client";
import { origineDuSite } from "@/lib/site";
import { geocodeur } from "@/lib/geocodage";
import { clientSupabase } from "@/lib/supabase/serveur";
import { offrirBon } from "./bon-cadeau/actions";

const ligne = z.object({ article_id: z.uuid(), quantite: z.number().int().min(0).max(99) });

const schemaCommande = z.object({
  lignes: z.array(ligne).max(100),
  gardees: z.array(z.uuid()).max(20),
  nouvelles: z
    .array(z.object({ recompense_id: z.uuid(), articles: z.array(ligne).max(20) }))
    .max(10),
  notes: z.string().trim().max(500),
  /** Bon cadeau à ajouter à la commande */
  bon: z
    .object({
      montant: z.number().int().min(MONTANT_MIN_BON).max(MONTANT_MAX_BON).multipleOf(100),
      pour: z.string().trim().min(1).max(60),
      message: z.string().trim().max(200),
    })
    .nullish(),
});

/** La commande est enregistrée ; le bon demandé a pu être créé, ou non (erreurBon). */
export type ResultatCommande =
  | { ok: true; bon?: { code: string; dateLivraison: string }; erreurBon?: string }
  | { ok: false; erreur: string };

export type DemandeCommande = z.input<typeof schemaCommande>;

/** Notification sur le téléphone des administrateurs (jamais bloquante). */
async function notifierEquipe(type: "inscription" | "commande" | "modification" | "annulation", ref: string) {
  try {
    const supabase = await clientSupabase();
    const { error } = await supabase.rpc("demander_alerte_equipe", { p_type: type, p_ref: ref });
    if (error) console.error("Notification équipe :", error.message);
  } catch (e) {
    console.error("Notification équipe :", e);
  }
}

const TYPE_NOTIFICATION = { nouvelle: "commande", modifiee: "modification", annulee: "annulation" } as const;

/**
 * Après une commande en ligne : notification aux administrateurs (plus d'e-mail
 * à l'équipe) et e-mail au client (confirmation, modification ou annulation).
 */
async function alerter(
  evenement: EvenementCommande,
  commandeId: string,
  client: { prenom: string; email: string | null; cloture: string | null },
) {
  await notifierEquipe(TYPE_NOTIFICATION[evenement], commandeId);
  if (!client.email) return;
  const commande = await lireCommandeClient(commandeId);
  if (!commande) return;
  await envoyerAuClient(
    client.email,
    emailCommandeClient(evenement, {
      prenom: client.prenom,
      dateLivraison: commande.date_livraison,
      lignes: commande.lignes,
      offerts: commande.recompenses.flatMap((r) =>
        r.cadeaux.map((c) => ({ libelle: c.libelle, quantite: c.quantite, recompense: r.nom })),
      ),
      notes: commande.notes,
      cloture: client.cloture ? formaterEcheance(client.cloture) : null,
      lien: `${await origineDuSite()}/espace`,
      telephone: TELEPHONE_COMMANDES.affiche,
      soldeCompte: evenement === "annulee" ? 0 : await lireMonSolde().catch(() => 0),
    }),
  );
}

/** Commander, ou modifier sa commande de la semaine. */
export async function commanderEnLigne(demande: DemandeCommande): Promise<ResultatCommande> {
  const { situation, utilisateur } = await exigerClientRelie();
  const saisie = schemaCommande.safeParse(demande);
  if (!saisie.success) return { ok: false, erreur: "Commande invalide : rechargez la page et réessayez." };

  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("passer_commande", {
    p_lignes: saisie.data.lignes.filter((l) => l.quantite > 0),
    p_recompenses_gardees: saisie.data.gardees,
    p_nouvelles_recompenses: saisie.data.nouvelles,
    p_notes: saisie.data.notes || undefined,
  });
  if (error) return { ok: false, erreur: messageErreur(error) };

  const r = z.object({ commande_id: z.uuid(), nouvelle: z.boolean() }).parse(data);
  // Avant l'e-mail de confirmation, pour que le bon y figure
  const { bon } = saisie.data;
  const offert = bon ? await offrirBon(bon.montant, bon.pour, bon.message) : null;
  await alerter(r.nouvelle ? "nouvelle" : "modifiee", r.commande_id, {
    prenom: situation.prenom,
    email: utilisateur.email,
    cloture: situation.cloture,
  });
  revalidatePath("/espace", "layout");
  if (!offert) return { ok: true };
  return offert.ok
    ? { ok: true, bon: { code: offert.code, dateLivraison: offert.dateLivraison } }
    : { ok: true, erreurBon: offert.erreur };
}

function nomCompletClient(s: { prenom: string; nom: string }, email: string | null) {
  return nomComplet(s) + (email ? ` (${email})` : "");
}

export async function annulerMaCommande(commandeId: string): Promise<Resultat> {
  const { situation, utilisateur } = await exigerClientRelie();
  if (!z.uuid().safeParse(commandeId).success) return { ok: false, erreur: "Commande introuvable." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("annuler_ma_commande", { p_commande_id: commandeId });
  if (error) return { ok: false, erreur: messageErreur(error) };
  await alerter("annulee", commandeId, { prenom: situation.prenom, email: utilisateur.email, cloture: null });
  revalidatePath("/espace", "layout");
  return { ok: true };
}

const schemaCoordonnees = z.object({
  telephone: z
    .string()
    .trim()
    .min(1, "Indiquez un numéro de téléphone.")
    .transform((t, ctx) => {
      const n = normaliserTelephone(t);
      if (!n) {
        ctx.addIssue({ code: "custom", message: "Numéro de téléphone invalide." });
        return z.NEVER;
      }
      return n;
    }),
  notesLivraison: z.string().trim().max(500, "500 caractères au plus."),
});

export async function modifierMesCoordonnees(donnees: { telephone: string; notesLivraison: string }): Promise<Resultat> {
  await exigerClientRelie();
  const saisie = schemaCoordonnees.safeParse(donnees);
  if (!saisie.success) {
    const champs: Record<string, string> = {};
    for (const i of saisie.error.issues) champs[String(i.path[0])] ??= i.message;
    return { ok: false, erreur: "Vérifiez les champs signalés.", champs };
  }
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("modifier_mes_coordonnees", {
    p_telephone: saisie.data.telephone,
    p_notes_livraison: saisie.data.notesLivraison,
  });
  if (error) return { ok: false, erreur: messageErreur(error) };
  revalidatePath("/espace", "layout");
  return { ok: true };
}

const schemaInscription = z.object({
  prenom: z.string().trim().max(100),
  nom: z.string().trim().min(1, "Indiquez votre nom.").max(100),
  telephone: schemaCoordonnees.shape.telephone,
  adresse: z.object(
    {
      ligne: z.string().trim().min(1, "Choisissez votre adresse dans la liste.").max(200),
      codePostal: z.string().trim().regex(/^\d{5}$/, "Code postal à 5 chiffres."),
      commune: z.string().trim().min(1).max(100),
      codeInsee: z.string().nullable(),
      lat: z.number().min(-90).max(90).nullable(),
      lng: z.number().min(-180).max(180).nullable(),
    },
    { error: "Choisissez votre adresse dans la liste." },
  ),
  complement: z.string().trim().max(200),
  notesLivraison: z.string().trim().max(500, "500 caractères au plus."),
  parrain: z.string().trim().max(100),
  connuPar: z.string().trim().max(100).default(""),
  /** Case « J'accepte de recevoir par SMS… » (non cochée par défaut) */
  consentementSms: z.boolean().default(false),
});

export type DemandeInscription = z.input<typeof schemaInscription>;

const CODE_INVALIDE = "Code invalide, veuillez réessayer.";

/** Le code de parrainage tapé par le filleul est-il valide ? (oui / non seulement) */
export async function verifierCodeParrainage(code: string): Promise<boolean> {
  await exigerClient();
  const normalise = normaliserCode(code.slice(0, 40));
  if (!codeComplet(normalise)) return false;
  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("verifier_code_parrainage", { p_code: normalise });
  if (error) {
    console.error("Code de parrainage :", error.message);
    return false;
  }
  return data === true;
}

/** Coordonnées d'un nouveau client (inscription à valider par l'équipe). */
export async function envoyerMonInscription(demande: DemandeInscription): Promise<Resultat> {
  const { utilisateur } = await exigerClient();
  if (demande.parrain?.trim() && !(await verifierCodeParrainage(demande.parrain))) {
    return { ok: false, erreur: "Vérifiez les champs signalés.", champs: { parrain: CODE_INVALIDE } };
  }
  const saisie = schemaInscription.safeParse(demande);
  if (!saisie.success) {
    const champs: Record<string, string> = {};
    for (const i of saisie.error.issues) champs[i.path.map(String).join(".")] ??= i.message;
    return { ok: false, erreur: "Vérifiez les champs signalés.", champs };
  }
  const d = saisie.data;
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("envoyer_inscription", {
    p_prenom: d.prenom,
    p_nom: d.nom,
    p_telephone: d.telephone,
    p_adresse: d.adresse.ligne,
    p_complement_adresse: d.complement,
    p_code_postal: d.adresse.codePostal,
    p_commune: d.adresse.commune,
    p_code_insee: d.adresse.codeInsee ?? "",
    p_lat: d.adresse.lat as number,
    p_lng: d.adresse.lng as number,
    p_notes_livraison: d.notesLivraison,
    p_parrain: d.parrain ? normaliserCode(d.parrain) : "",
  });
  if (error) return { ok: false, erreur: messageErreur(error) };

  if (d.connuPar) {
    const { error: e2 } = await supabase.rpc("preciser_connu_par", { p_texte: d.connuPar });
    if (e2) console.error("Comment nous avez-vous connu :", e2.message);
  }
  if (d.consentementSms) {
    const { error: e3 } = await supabase.rpc("noter_consentement_sms", { p_accord: true, p_source: "inscription" });
    if (e3) console.error("Accord SMS :", e3.message);
  }
  await notifierEquipe("inscription", utilisateur.id);
  await envoyerAlerte({
    ...alerteInscription({
      nom: nomComplet(d),
      email: utilisateur.email ?? "",
      telephone: d.telephone,
      adresse: `${d.adresse.ligne}${d.complement ? `, ${d.complement}` : ""}, ${d.adresse.codePostal} ${d.adresse.commune}`,
      parrain: d.parrain ? `code ${formaterCode(d.parrain)}` : null,
      connuPar: d.connuPar || null,
      lien: `${await origineDuSite()}/clients/inscriptions`,
    }),
    repondreA: utilisateur.email ?? undefined,
  });
  revalidatePath("/espace", "layout");
  return { ok: true };
}

/**
 * Le même envoi, depuis un formulaire classique : quand le script du site ne
 * tourne pas sur le téléphone (ancien navigateur, page pas encore prête),
 * le formulaire part quand même. L'adresse tapée (sans choix dans la liste)
 * est retrouvée par le serveur ; sinon les champs « à la main » sont repris.
 */
export async function envoyerInscriptionSansScript(formulaire: FormData): Promise<void> {
  const texte = (cle: string) => {
    const v = formulaire.get(cle);
    return typeof v === "string" ? v.trim() : "";
  };
  let adresse: DemandeInscription["adresse"] | undefined;
  if (texte("ligne") && texte("codePostal")) {
    adresse = { ligne: texte("ligne"), codePostal: texte("codePostal"), commune: texte("commune"), codeInsee: null, lat: null, lng: null };
  } else if (texte("adresseTexte").length >= 5) {
    try {
      const [trouvee] = await geocodeur.rechercherAdresses(texte("adresseTexte").slice(0, 200), { limite: 1 });
      if (trouvee && trouvee.precision !== "commune") {
        adresse = {
          ligne: trouvee.ligne,
          codePostal: trouvee.codePostal,
          commune: trouvee.commune,
          codeInsee: trouvee.codeInsee,
          lat: trouvee.lat,
          lng: trouvee.lng,
        };
      }
    } catch (e) {
      console.error("Adresse (envoi sans script) :", e);
    }
  }
  const choixConnu = texte("connuParChoix");
  const r = await envoyerMonInscription({
    prenom: texte("prenom"),
    nom: texte("nom"),
    telephone: texte("telephone"),
    adresse: adresse as DemandeInscription["adresse"],
    complement: texte("complement"),
    notesLivraison: texte("notesLivraison"),
    parrain: texte("parrain"),
    connuPar: choixConnu === "Autre" ? texte("connuPar") : choixConnu,
    consentementSms: formulaire.get("consentementSms") === "on",
  });
  if (!r.ok) {
    const detail = r.champs ? Object.values(r.champs)[0] : null;
    redirect(`/espace/bienvenue?erreur=${encodeURIComponent(detail ? `${r.erreur} ${detail}` : r.erreur)}`);
  }
  redirect("/espace");
}

/** RGPD : suppression du compte et de toutes les données du client. */
export async function supprimerMonCompte(formulaire: FormData): Promise<void> {
  await exigerClient();
  if (formulaire.get("confirmation") !== "oui") redirect("/espace/compte/supprimer?erreur=confirmation");
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("supprimer_mon_compte");
  if (error) redirect("/espace/compte/supprimer?erreur=echec");
  await supabase.auth.signOut();
  redirect("/connexion?message=supprime");
}

// --- Notifications de livraison ---------------------------------------------------

const schemaAbonnement = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

/** Abonne ce téléphone aux notifications de livraison. */
export async function enregistrerMonAbonnement(abonnement: unknown, appareil: string): Promise<Resultat> {
  await exigerClient();
  const saisie = schemaAbonnement.safeParse(abonnement);
  if (!saisie.success) return { ok: false, erreur: "Ce téléphone n'a pas pu être abonné." };
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("enregistrer_abonnement_push", {
    p_endpoint: saisie.data.endpoint,
    p_p256dh: saisie.data.keys.p256dh,
    p_auth: saisie.data.keys.auth,
    p_appareil: appareil.slice(0, 200),
  });
  if (error) return { ok: false, erreur: messageErreur(error) };
  return { ok: true };
}

export async function supprimerMonAbonnement(endpoint: string): Promise<Resultat> {
  await exigerClient();
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("supprimer_abonnement_push", { p_endpoint: endpoint.slice(0, 1000) });
  if (error) return { ok: false, erreur: messageErreur(error) };
  return { ok: true };
}

// --- Avis après livraison ------------------------------------------------------------

const schemaAvis = z
  .object({
    commandeId: z.uuid(),
    note: z.number().int().min(1).max(5).nullable(),
    commentaire: z.string().trim().max(1000, "1 000 caractères au plus."),
  })
  .refine((a) => a.note !== null || a.commentaire.length > 0, { message: "Choisissez une note ou écrivez un commentaire." });

export async function donnerMonAvis(donnees: z.input<typeof schemaAvis>): Promise<Resultat> {
  const { situation, utilisateur } = await exigerClientRelie();
  const saisie = schemaAvis.safeParse(donnees);
  if (!saisie.success) return { ok: false, erreur: saisie.error.issues[0]?.message ?? "Avis invalide." };
  const d = saisie.data;
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("donner_mon_avis", {
    p_commande_id: d.commandeId,
    p_note: d.note as number,
    p_commentaire: d.commentaire,
  });
  if (error) return { ok: false, erreur: messageErreur(error) };

  const commande = await lireCommandeClient(d.commandeId);
  await envoyerAlerte({
    ...alerteAvis({
      client: nomCompletClient(situation, utilisateur.email),
      dateLivraison: commande?.date_livraison ?? "",
      note: d.note,
      commentaire: d.commentaire || null,
      lien: `${await origineDuSite()}/clients/retours`,
    }),
    repondreA: utilisateur.email ?? undefined,
  });
  revalidatePath("/espace", "layout");
  return { ok: true };
}

/** Mon compte : le client donne ou retire son accord pour recevoir les SMS. */
export async function changerMonConsentementSms(accord: boolean): Promise<Resultat> {
  await exigerClient();
  const supabase = await clientSupabase();
  const { error } = await supabase.rpc("noter_consentement_sms", { p_accord: accord === true, p_source: "espace_client" });
  if (error) return { ok: false, erreur: messageErreur(error) };
  revalidatePath("/espace/compte");
  return { ok: true };
}

const schemaNonAimes = z
  .array(z.string().trim().max(LONGUEUR_MAX_PRODUIT, `${LONGUEUR_MAX_PRODUIT} caractères au plus par produit.`))
  .max(MAX_NON_AIMES, `${MAX_NON_AIMES} produits au plus.`);

/** « Ce que je n'aime pas » : le client enregistre sa liste (nettoyée par la base). */
export async function changerMesNonAimes(liste: string[]): Promise<{ ok: true; liste: string[] } | { ok: false; erreur: string }> {
  await exigerClient();
  const saisie = schemaNonAimes.safeParse(liste);
  if (!saisie.success) return { ok: false, erreur: saisie.error.issues[0]?.message ?? "Liste invalide." };
  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("changer_mes_non_aimes", { p_liste: saisie.data });
  if (error) return { ok: false, erreur: messageErreur(error) };
  revalidatePath("/espace/compte");
  return { ok: true, liste: data ?? [] };
}
