import { pastillesInfos, provenanceIngredient } from "@/lib/domaine/recettes";
import { lignesComposition, type PaniersPublics } from "@/lib/paniers-publics";

/**
 * Recette de la semaine (page publique et espace client) : ingrédients repérés
 * dans le panier ou les suppléments, étapes numérotées, astuce.
 */
export function RecetteSemaine({
  recette,
  paniers,
  supplements,
  sorte = "salee",
  surtitre,
}: {
  recette: NonNullable<PaniersPublics["recette"]>;
  paniers: PaniersPublics["paniers"];
  supplements: PaniersPublics["supplements"];
  /** sucree : recette gourmande sucrée (panier à 50 €) */
  sorte?: "salee" | "sucree";
  /** Remplace « Recette salée / sucrée de la semaine » (historique) */
  surtitre?: string;
}) {
  // Du plus petit panier au plus grand : un ingrédient du petit panier est « dans le panier », un produit
  // présent seulement dans un plus grand porte le nom de ce panier (« Dans le Panier 50 € »)
  const parPrix = [...paniers].sort((a, b) => a.prix_centimes - b.prix_centimes);
  const nomsSupplements = supplements.map((s) => s.nom);
  const provenance = (ingredient: string): string | null => {
    for (const [i, p] of parPrix.entries()) {
      if (provenanceIngredient(ingredient, lignesComposition(p.contenu), []) === "panier") {
        return i === 0 || !p.nom ? "Dans le panier" : `Dans le ${p.nom}`;
      }
    }
    return provenanceIngredient(ingredient, [], nomsSupplements) ? "En supplément" : null;
  };
  const infos = pastillesInfos(recette.infos);
  const sucree = sorte === "sucree";
  const libelle = sucree ? "Recette sucrée de la semaine" : "Recette salée de la semaine";
  return (
    <section
      aria-label={surtitre ?? libelle}
      className={`flex flex-col gap-4 rounded-3xl p-5 ring-1 ${sucree ? "bg-peche-50 ring-peche-600/20" : "bg-white ring-marque-100"}`}
    >
      <div className="flex flex-col gap-2">
        <p className="text-xs font-extrabold tracking-widest text-peche-600 uppercase">
          {sucree ? "🍰 " : "🍳 "}
          {surtitre ?? libelle}
        </p>
        <h2 className="font-titre text-2xl leading-tight text-balance text-marque-800">{recette.titre}</h2>
        {infos.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {infos.map((x) => (
              <li key={x} className="rounded-full bg-marque-50 px-3 py-1 text-sm font-bold text-marque-900">
                {x}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <h3 className="mb-1 text-sm font-extrabold tracking-wider text-stone-600 uppercase">Ingrédients</h3>
          <ul className="divide-y divide-dashed divide-marque-100">
            {lignesComposition(recette.ingredients).map((l, i) => {
              const origine = provenance(l);
              return (
                <li key={i} className="flex justify-between gap-3 py-1.5">
                  <span>{l}</span>
                  {origine && (
                    <span className="shrink-0 self-center text-right text-xs font-extrabold tracking-wide text-feuille-700 uppercase">
                      {origine}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-extrabold tracking-wider text-stone-600 uppercase">Préparation</h3>
          <ol className="flex flex-col gap-3">
            {lignesComposition(recette.etapes).map((l, i) => (
              <li key={i} className="grid grid-cols-[2rem_1fr] gap-3">
                <span className="grid size-8 place-items-center rounded-full bg-marque-800 text-sm font-extrabold text-white">
                  {i + 1}
                </span>
                <span>{l.replace(/^\d+[.)-]\s*/, "")}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      {recette.astuce && (
        <p className="rounded-2xl bg-marque-50 px-4 py-3">
          <strong className="text-feuille-700">Astuce : </strong>
          {recette.astuce}
        </p>
      )}
    </section>
  );
}

