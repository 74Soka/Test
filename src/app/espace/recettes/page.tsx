import type { Metadata } from "next";
import Link from "next/link";
import { exigerClientRelie } from "@/lib/auth";
import { formaterSemaine, numeroSemaine } from "@/lib/domaine/dates";
import { pastillesInfos } from "@/lib/domaine/recettes";
import { correspond } from "@/lib/domaine/texte";
import { lireRecettesClient, type RecetteClient } from "@/lib/espace-client";
import { RecetteSemaine } from "@/components/recette-semaine";
import { Bouton, EnTetePage, EtatVide } from "@/components/ui";

export const metadata: Metadata = { title: "Recettes" };

/** Recette au format attendu par RecetteSemaine : les contenus de la semaine servent à repérer les ingrédients du panier. */
function Recette({ r, surtitre }: { r: RecetteClient; surtitre?: string }) {
  return (
    <RecetteSemaine
      recette={{ titre: r.titre, infos: r.infos, ingredients: r.ingredients, etapes: r.etapes, astuce: r.astuce }}
      paniers={r.paniers}
      supplements={[]}
      sorte={r.sorte}
      surtitre={surtitre}
    />
  );
}

export default async function PageRecettes({ searchParams }: PageProps<"/espace/recettes">) {
  await exigerClientRelie();
  const sp = await searchParams;
  const recherche = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const recettes = await lireRecettesClient();
  // Les recettes de la dernière semaine en grand (salée puis sucrée), les autres dans la liste
  const derniereSemaine = recettes[0]?.semaine;
  const dernieres = recettes.filter((r) => r.semaine === derniereSemaine);
  const anciennes = recettes.filter((r) => r.semaine !== derniereSemaine);
  const trouvees = recherche
    ? recettes.filter((r) => correspond(recherche, [r.titre, r.ingredients, r.infos]))
    : anciennes;

  return (
    <>
      <EnTetePage titre="Recettes" sousTitre="Chaque semaine, une recette salée et une sucrée avec les produits du panier" />
      {recettes.length === 0 ? (
        <EtatVide>La première recette arrive bientôt.</EtatVide>
      ) : (
        <div className="space-y-5">
          <form role="search" className="flex gap-2">
            <label htmlFor="q" className="sr-only">
              Chercher une recette
            </label>
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={recherche}
              placeholder="Ex. : courge, poireau"
              className="min-h-12 min-w-0 flex-1 rounded-2xl bg-white px-4 text-base ring-1 ring-stone-300 focus:ring-2 focus:ring-marque-600 focus:outline-none"
            />
            <Bouton type="submit">Chercher</Bouton>
          </form>

          {!recherche && dernieres.map((r) => <Recette key={r.sorte} r={r} />)}

          <section aria-label={recherche ? "Résultats" : "Toutes les recettes"} className="space-y-3">
            <h2 className="font-titre text-xl text-marque-800">
              {recherche ? `${trouvees.length} recette${trouvees.length > 1 ? "s" : ""} pour « ${recherche} »` : "Les recettes précédentes"}
            </h2>
            {recherche && (
              <Link href="/espace/recettes" className="inline-flex min-h-12 items-center font-semibold text-marque-800 underline">
                Voir toutes les recettes
              </Link>
            )}
            {trouvees.length === 0 ? (
              <p className="text-stone-600">
                {recherche ? "Aucune recette avec ce mot. Essayez un autre ingrédient." : "Les prochaines recettes s'ajouteront ici."}
              </p>
            ) : (
              <ul className="space-y-3">
                {trouvees.map((r) => (
                  <li key={`${r.semaine}-${r.sorte}`}>
                    <details className="group rounded-3xl bg-white ring-1 ring-marque-100 open:ring-marque-300">
                      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
                        <span className="min-w-0">
                          <span className="block font-bold text-marque-900">
                            <span aria-label={r.sorte === "sucree" ? "Sucré" : "Salé"}>{r.sorte === "sucree" ? "🍰" : "🍳"}</span>{" "}
                            {r.titre}
                          </span>
                          <span className="block text-sm text-stone-600">
                            {formaterSemaine(r.semaine)} · n° {numeroSemaine(r.semaine).semaine}
                            {pastillesInfos(r.infos).length > 0 && ` · ${pastillesInfos(r.infos).join(" · ")}`}
                          </span>
                        </span>
                        <span aria-hidden className="text-2xl text-marque-700 transition group-open:rotate-90">›</span>
                      </summary>
                      <div className="px-2 pb-2">
                        <Recette r={r} surtitre={r.sorte === "sucree" ? "Recette sucrée" : "Recette salée"} />
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
