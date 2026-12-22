/** Commande habituelle (« abonnement » sans engagement) : textes et calculs partagés. */
import { ajouterJours, type DateIso } from "@/lib/domaine/dates";
import { piecesCoffret } from "@/lib/domaine/coffret";

/** Message affiché au client, validé par le propriétaire. */
export const TEXTE_SANS_ENGAGEMENT = {
  titre: "Vous n'avez plus rien à faire !",
  corps:
    "Votre panier arrivera chaque semaine. Cela ne vous engage en rien : si vous ne voulez pas de panier une semaine, prévenez-nous en un clic, avant le vendredi 12 h.",
} as const;

/** Date de livraison d'une semaine (lundi) pour le jour du secteur (1 = lundi … 7 = dimanche). */
export function dateDansLaSemaine(lundi: DateIso, jour: number): DateIso {
  return ajouterJours(lundi, jour - 1);
}

/** Articles qu'on peut mettre dans une commande habituelle (pas les coffrets à composer). */
export function proposableEnHabituelle(article: { nom: string; categorie: string }): boolean {
  return article.categorie === "panier" || piecesCoffret(article.nom) === null;
}

export type LigneHabituelle = { article_id: string; quantite: number };

/** Total d'une commande habituelle au prix du catalogue (articles retirés ignorés). */
export function totalHabituel(lignes: LigneHabituelle[], prix: Map<string, number>): number {
  return lignes.reduce((t, l) => t + (prix.get(l.article_id) ?? 0) * l.quantite, 0);
}

/** Absence qui couvre ce jour, s'il y en a une. */
export function absenceLe<T extends { du: DateIso; au: DateIso }>(absences: T[], jour: DateIso): T | undefined {
  return absences.find((a) => a.du <= jour && jour <= a.au);
}
