/** Bons cadeaux : montants, code, texte à partager. */
import { formaterPrix } from "@/lib/domaine/argent";

export const MONTANTS_BON = [3000, 5000] as const;
export const MONTANT_MIN_BON = 1000;
export const MONTANT_MAX_BON = 50000;

/** « ABCDEFGH » → « ABCD-EFGH » */
export function formaterCodeBon(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Saisie « 40 », « 40 € », « 40,00 » → 4000 (euros entiers de 10 à 500), sinon null. */
export function montantBonSaisi(saisie: string): number | null {
  const m = /^\s*(\d{1,3})(?:[.,]0{1,2})?\s*€?\s*$/.exec(saisie);
  if (!m) return null;
  const centimes = Number(m[1]) * 100;
  return centimes >= MONTANT_MIN_BON && centimes <= MONTANT_MAX_BON ? centimes : null;
}

export type EtatBon = "annule" | "utilise" | "attente_paiement" | "a_utiliser" | "expire";

export function etatBon(
  b: { annule_le: string | null; beneficiaire_id: string | null; paye_le: string | null; expire_le: string },
  aujourdhui: string,
): EtatBon {
  if (b.annule_le) return "annule";
  if (b.beneficiaire_id) return "utilise";
  if (b.expire_le < aujourdhui) return "expire";
  return b.paye_le ? "a_utiliser" : "attente_paiement";
}

export const LIBELLES_ETAT_BON: Record<EtatBon, string> = {
  annule: "Annulé",
  utilise: "Utilisé",
  attente_paiement: "À régler au livreur",
  a_utiliser: "Payé, pas encore utilisé",
  expire: "Expiré",
};

/** Message envoyé par l'acheteur (SMS, WhatsApp…). */
export function texteAPartager(b: { code: string; montantCentimes: number; pour: string; message?: string | null }, site: string) {
  return [
    `🎁 ${b.pour}, je t'offre un bon cadeau de ${formaterPrix(b.montantCentimes)} chez Frais et Français : des paniers de fruits et légumes livrés chez toi !`,
    b.message ? `« ${b.message} »` : null,
    `Ton code : ${formaterCodeBon(b.code)}`,
    `À saisir dans ton espace client : ${site}/espace/bon-cadeau (valable 1 an).`,
  ]
    .filter(Boolean)
    .join("\n");
}
