import { DetailARegler } from "@/components/a-regler";
import { formaterPrix } from "@/lib/domaine/argent";
import { totalCommande } from "@/lib/domaine/commandes";
import type { ArticleCatalogue, CommandeClient } from "@/lib/espace-client";
import { Carte, TitreSection } from "@/components/ui";
import { ListeProduits, NomProduit } from "@/components/produit";
import { lignesComposition } from "@/lib/domaine/produits";

/** Contenu des paniers de la semaine. */
export function CompositionPaniers({
  paniers,
  contenus,
  titre = "Dans les paniers",
  sousTitre,
}: {
  paniers: Pick<ArticleCatalogue, "id" | "nom" | "prix_centimes">[];
  contenus: Record<string, string>;
  titre?: string;
  sousTitre?: string;
}) {
  return (
    <Carte aria-label={titre}>
      <TitreSection>{titre}</TitreSection>
      {sousTitre && <p className="-mt-2 mb-3 text-sm text-stone-600">{sousTitre}</p>}
      <div className="space-y-4">
        {paniers.map((p) => (
          <div key={p.id}>
            <p className="flex items-baseline justify-between gap-2 font-bold">
              <span>{p.nom}</span>
              <span className="text-marque-800">{formaterPrix(p.prix_centimes)}</span>
            </p>
            {contenus[p.id] ? (
              <div className="text-stone-700">
                <ListeProduits lignes={lignesComposition(contenus[p.id])} />
              </div>
            ) : (
              <p className="mt-1 text-sm text-stone-500">La composition sera bientôt publiée.</p>
            )}
          </div>
        ))}
      </div>
    </Carte>
  );
}

/** Récapitulatif d'une commande : articles, cadeaux, message, total. */
export function RecapCommande({
  commande,
  soldeCompte,
  contenus,
}: {
  commande: Pick<CommandeClient, "lignes" | "recompenses" | "notes">;
  /** Solde du client (commande à venir) : ajouté ou déduit du montant à régler */
  soldeCompte?: number;
  /** Contenu des paniers de la semaine de la commande (article → texte) : « Voir le contenu » sous chaque panier */
  contenus?: Record<string, string>;
}) {
  const lignes = [...commande.lignes].sort((a, b) =>
    a.categorie === b.categorie ? 0 : a.categorie === "panier" ? -1 : 1,
  );
  return (
    <div className="space-y-2">
      <ul className="space-y-1">
        {lignes.map((l) => (
          <li key={l.article_id ?? `libre-${l.libelle}`}>
            <div className="flex justify-between gap-2">
              <NomProduit nom={l.libelle} prefixe={`${l.quantite} × `} />
              <span className="tabular-nums text-stone-700">{formaterPrix(l.quantite * l.prix_unitaire_centimes)}</span>
            </div>
            {l.categorie === "panier" && l.article_id && contenus?.[l.article_id] && (
              <details className="group mt-1 rounded-2xl bg-feuille-50 px-3 text-stone-700">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-semibold text-feuille-800">
                  <span>
                    <span className="group-open:hidden">Voir le contenu</span>
                    <span className="hidden group-open:inline">Masquer le contenu</span>
                  </span>
                  <span aria-hidden className="transition group-open:rotate-90">›</span>
                </summary>
                <div className="pb-2">
                  <ListeProduits lignes={lignesComposition(contenus[l.article_id])} />
                </div>
              </details>
            )}
          </li>
        ))}
        {commande.recompenses.flatMap((r) =>
          r.cadeaux.map((c) => (
            <li key={`${r.id}-${c.article_id}`} className="flex justify-between gap-2 text-peche-700">
              <NomProduit nom={c.libelle} prefixe={`🎁 ${c.quantite} × `} />
              <span>offert</span>
            </li>
          )),
        )}
      </ul>
      {commande.notes && <p className="text-sm text-stone-600">Votre message : « {commande.notes} »</p>}
      {soldeCompte !== undefined ? (
        <DetailARegler total={totalCommande(commande.lignes)} solde={soldeCompte} className="border-t border-stone-200 pt-2" />
      ) : (
        <p className="flex justify-between border-t border-stone-200 pt-2 font-bold">
          <span>Total</span>
          <span className="tabular-nums">{formaterPrix(totalCommande(commande.lignes))}</span>
        </p>
      )}
    </div>
  );
}
