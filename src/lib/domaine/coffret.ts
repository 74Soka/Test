/**
 * Coffret de confitures au choix (ex. « 🎁 Coffret de Noël – 3 confitures
 * artisanales ») : le client choisit les parfums, notés en tête de la note de
 * sa commande (« 🎁 Coffret : framboise, fraise, figue »), que l'équipe et le
 * livreur lisent déjà.
 */

/** Nombre de confitures à choisir pour cet article (null : pas un coffret). */
export function piecesCoffret(nom: string): number | null {
  if (!/coffret/i.test(nom)) return null;
  const n = Number(/(\d+)\s*confitures?/i.exec(nom)?.[1]);
  return Number.isInteger(n) && n > 0 && n <= 10 ? n : null;
}

/** Parfums proposés : les confitures du catalogue (« Confiture artisanale – figue » → « figue »). */
export function parfumsDisponibles(noms: string[]): string[] {
  return noms.flatMap((nom) => {
    const m = /^confiture[^–-]*[–-]\s*(.+)$/i.exec(nom.trim());
    return m ? [m[1].trim()] : [];
  });
}

const PREFIXE = "🎁 Coffret";

/** Ligne de la note pour les coffrets choisis. */
export function ligneCoffrets(choix: string[][]): string {
  if (choix.length === 0) return "";
  if (choix.length === 1) return `${PREFIXE} : ${choix[0].join(", ")}`;
  return `${PREFIXE}s : ${choix.map((c, i) => `${i + 1}) ${c.join(", ")}`).join(" ; ")}`;
}

/** Sépare la ligne des coffrets du reste de la note. */
export function extraireCoffrets(notes: string): {
  reste: string;
  choix: string[][];
} {
  const lignes = notes.split("\n");
  const i = lignes.findIndex((l) => l.startsWith(PREFIXE));
  if (i < 0) return { reste: notes, choix: [] };
  const valeur = lignes[i].replace(/^🎁 Coffrets? : /, "");
  const choix = valeur.includes(") ")
    ? valeur.split(" ; ").map((c) => c.replace(/^\d+\) /, "").split(", "))
    : [valeur.split(", ")];
  lignes.splice(i, 1);
  return { reste: lignes.join("\n").trim(), choix };
}

/** Note complète : la ligne des coffrets, puis le message du client. */
export function notesAvecCoffrets(reste: string, choix: string[][]): string {
  const remplis = choix.map((c) => c.filter(Boolean)).filter((c) => c.length > 0);
  return [ligneCoffrets(remplis), reste.trim()].filter(Boolean).join("\n");
}
