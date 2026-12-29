import type { Metadata } from "next";
import Link from "next/link";
import { exigerClientRelie } from "@/lib/auth";
import { formaterDate, lundiDeLaSemaine, majuscule } from "@/lib/domaine/dates";
import { LIBELLES_STATUT } from "@/lib/domaine/commandes";
import { lireCompositionsSemaines, lireMesAvis, listerMesCommandes } from "@/lib/espace-client";
import { Carte, EnTetePage, EtatVide, LienBouton, Pastille } from "@/components/ui";
import { RecapCommande } from "../composants";
import { lirePhotosLivraison } from "@/lib/photos-livraison";
import { PhotoLivraison } from "@/components/photo-livraison";

export const metadata: Metadata = { title: "Mes commandes" };

export default async function PageMesCommandes() {
  await exigerClientRelie();
  const commandes = await listerMesCommandes();
  const livrees = commandes.filter((c) => c.statut === "livree").map((c) => c.id);
  const [avis, photos, compositions] = await Promise.all([
    lireMesAvis(livrees),
    lirePhotosLivraison(livrees),
    lireCompositionsSemaines(commandes.map((c) => lundiDeLaSemaine(c.date_livraison))),
  ]);

  return (
    <>
      <EnTetePage titre="Mes commandes" />
      {commandes.length === 0 ? (
        <EtatVide
          action={
            <LienBouton href="/espace/commander" taille="grand">
              Commander
            </LienBouton>
          }
        >
          Vous n&apos;avez pas encore commandé.
        </EtatVide>
      ) : (
        <ul className="space-y-3">
          {commandes.map((c) => (
            <li key={c.id}>
              <Carte aria-label={`Commande du ${formaterDate(c.date_livraison)}`} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold">{majuscule(formaterDate(c.date_livraison, { annee: true }))}</p>
                  <Pastille couleur={c.statut === "livree" ? "vert" : c.statut === "annulee" ? "rouge" : "bleu"}>
                    {LIBELLES_STATUT[c.statut]}
                  </Pastille>
                </div>
                {photos.has(c.id) && <PhotoLivraison lien={photos.get(c.id)!.lien} />}
                <RecapCommande commande={c} contenus={compositions.get(lundiDeLaSemaine(c.date_livraison))} />
                {c.statut === "livree" &&
                  (avis.has(c.id) ? (
                    <Link href={`/espace/avis/${c.id}`} className="block text-sm text-stone-600">
                      Votre avis : {avis.get(c.id)!.note ? `${"★".repeat(avis.get(c.id)!.note!)}${"☆".repeat(5 - avis.get(c.id)!.note!)}` : ""}{" "}
                      {avis.get(c.id)!.commentaire && `« ${avis.get(c.id)!.commentaire} »`}{" "}
                      <span className="font-semibold text-marque-800 underline">modifier</span>
                    </Link>
                  ) : (
                    <LienBouton href={`/espace/avis/${c.id}`} variante="secondaire" taille="petit">
                      Donner mon avis
                    </LienBouton>
                  ))}
              </Carte>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
