/** « Ce que je n'aime pas » : produits tirés des compositions des paniers, suggestions pendant la saisie. */

export const MAX_NON_AIMES = 30;
export const LONGUEUR_MAX_PRODUIT = 40;

/** Clé de comparaison : minuscules, sans accents, sans « s » ou « x » final à chaque mot. */
export function cleProduit(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((mot) => (mot.length > 3 ? mot.replace(/[sx]$/, "") : mot))
    .join(" ");
}

const QUANTITE = /^\s*(?:\d+(?:[.,]\d+)?|½)\s*(?:(?:kg|kilos?|g|gr|grammes?|l|cl|ml)(?![a-zà-ÿ]))?\.?\s*/i;
const CONTENANT =
  /^(?:botte|barquette|grappe|sachet|bouquet|filet|pot|pi[eè]ce|t[eê]te|poign[eé]e|caisse|plateau|bocal|douzaine|demi-douzaine|lot|panier)s?\s+(?:de\s+|d['’]\s*)?/i;

/** Nom du produit d'une ligne de composition : « 1 kg pommes de terre BIO » → « Pommes de terre ». */
export function produitDepuisLigne(ligne: string): string | null {
  let t = ligne
    .replace(/\([^)]*\)/g, " ")
    .replace(/\bbio\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  t = t.replace(QUANTITE, "");
  t = t.replace(/^(?:de\s+|d['’]\s*)/i, "");
  t = t.replace(CONTENANT, "");
  t = t.replace(/[\s,.;:–-]+$/, "").trim();
  if (!/[a-zà-ÿ]/i.test(t) || t.length > LONGUEUR_MAX_PRODUIT) return null;
  return t.charAt(0).toLocaleUpperCase("fr") + t.slice(1);
}

/** Produits distincts (un par clé) de toutes les compositions, triés. */
export function produitsDesCompositions(contenus: string[]): string[] {
  const parCle = new Map<string, string>();
  for (const contenu of contenus) {
    for (const ligne of contenu.split("\n")) {
      const produit = produitDepuisLigne(ligne);
      if (!produit) continue;
      const cle = cleProduit(produit);
      if (cle && !parCle.has(cle)) parCle.set(cle, produit);
    }
  }
  return [...parCle.values()].sort((a, b) => a.localeCompare(b, "fr"));
}

/** Produits qui commencent (ou dont un mot commence) par ce qui est tapé, sauf ceux déjà dans la liste. */
export function suggestionsNonAimes(saisie: string, produits: string[], deja: string[], max = 6): string[] {
  const cle = cleProduit(saisie);
  if (!cle) return [];
  const exclus = new Set(deja.map(cleProduit));
  const tape = saisie
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  const commence = (p: string) =>
    p
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .some((mot, i, mots) => mots.slice(i).join(" ").startsWith(tape));
  const debut: string[] = [];
  const ailleurs: string[] = [];
  for (const p of produits) {
    if (exclus.has(cleProduit(p)) || !commence(p)) continue;
    (cleProduit(p).startsWith(cle) || p.toLowerCase().startsWith(tape) ? debut : ailleurs).push(p);
  }
  return [...debut, ...ailleurs].slice(0, max);
}

/** Ajoute un produit (nettoyé) s'il n'y est pas déjà ; la liste reste dans l'ordre de saisie. */
export function ajouterNonAime(liste: string[], produit: string): string[] {
  const p = produit.replace(/\s+/g, " ").trim();
  if (!p) return liste;
  if (liste.some((x) => x.toLowerCase() === p.toLowerCase())) return liste;
  return [...liste, p];
}

/** Libellé court pour l'équipe : « céleri, betterave ». */
export function resumeNonAimes(liste: string[]): string {
  return liste.map((p) => p.toLocaleLowerCase("fr")).join(", ");
}
