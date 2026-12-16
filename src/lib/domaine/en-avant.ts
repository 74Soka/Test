/** Suppléments mis en avant (ex. coffret de Noël) : en tête de liste, dans un encadré festif. */
export function enAvantDabord<T extends { mis_en_avant?: boolean }>(articles: T[]): T[] {
  return [...articles.filter((a) => a.mis_en_avant), ...articles.filter((a) => !a.mis_en_avant)];
}

/** Encadré chaleureux et festif (rouge et vert de Noël, doré), clair comme sombre. */
export const CLASSES_EN_AVANT = [
  "relative -mx-2 mt-5 mb-2 rounded-2xl px-3 pt-5 pb-3 shadow-[0_4px_16px_rgb(185_28_28/0.22)] ring-2 ring-red-400",
  "bg-gradient-to-br from-[#ffe8e5] via-[#fff6e3] to-[#e6f6ea]",
  "dark:from-[#3a1414] dark:via-[#2b2212] dark:to-[#122a1a] dark:ring-red-800",
].join(" ");

/** Petite étiquette au-dessus du nom : « 🎄 Idée cadeau de Noël » (ou « ⭐ À découvrir »). */
export function etiquetteEnAvant(nom: string): string {
  return /no[eë]l/i.test(nom) ? "🎄 Idée cadeau de Noël" : "⭐ À découvrir";
}
