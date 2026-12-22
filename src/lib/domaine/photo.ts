/** Photo du panier déposé : lien secret et règles d'affichage. */

/** Jours de conservation (effacée ensuite par la base). */
export const JOURS_CONSERVATION_PHOTO = 30;
/** Taille maximale (octets) acceptée par la base. */
export const POIDS_MAX_PHOTO = 700_000;
/** Plus grand côté de la photo réduite par le téléphone (pixels). */
export const COTE_MAX_PHOTO = 1280;

export function cheminPhoto(commandeId: string, cle: string): string {
  return `/api/photos/${commandeId}?cle=${cle}`;
}

/** Côtés réduits pour que le plus grand ne dépasse pas `max`, proportions gardées. */
export function dimensionsReduites(largeur: number, hauteur: number, max = COTE_MAX_PHOTO): { largeur: number; hauteur: number } {
  const plusGrand = Math.max(largeur, hauteur);
  if (plusGrand <= max) return { largeur, hauteur };
  const r = max / plusGrand;
  return { largeur: Math.round(largeur * r), hauteur: Math.round(hauteur * r) };
}
