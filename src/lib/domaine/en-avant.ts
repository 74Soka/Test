/** Suppléments mis en avant (ex. coffret de Noël) : en tête de liste, surlignés en rouge. */
export function enAvantDabord<T extends { mis_en_avant?: boolean }>(articles: T[]): T[] {
  return [...articles.filter((a) => a.mis_en_avant), ...articles.filter((a) => !a.mis_en_avant)];
}

/** Léger surlignement rouge de la ligne (clair comme sombre). */
export const CLASSES_EN_AVANT = "-mx-2 rounded-xl bg-red-50 px-2 ring-1 ring-red-200";
