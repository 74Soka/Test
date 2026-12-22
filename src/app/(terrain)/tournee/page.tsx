import type { Metadata } from "next";
import Link from "next/link";
import { exigerEquipe } from "@/lib/auth";
import {
  commandesPourEncaissements,
  listerArticles,
  listerCommandes,
  listerCommandesDuJour,
  listerSecteurs,
  soldesAvant,
} from "@/lib/donnees";
import { RecapEncaissements } from "@/components/recap-encaissements";
import { APreparer } from "@/components/a-preparer";
import { resumeLignes, totalCommande, articlesOfferts } from "@/lib/domaine/commandes";
import {
  ajouterJours,
  aujourdhui,
  estDateIso,
  formaterDate,
  formaterDateCourte,
  formaterSemaine,
  joursDeLaSemaine,
  jourSemaine,
  lundiDeLaSemaine,
  majuscule,
} from "@/lib/domaine/dates";
import { comparerSecteurs, LIBELLES_CRENEAU, secteurDeLivraison } from "@/lib/domaine/secteurs";
import { nomComplet } from "@/lib/domaine/texte";
import { EnTetePage, EtatVide, PointCouleur, cx } from "@/components/ui";
import { clePubliqueVapid, preparerNotifications } from "@/lib/notifications";
import { clientSupabase } from "@/lib/supabase/serveur";
import { Tournee, type ArretTournee } from "./tournee";
import { ordonnerSelonPreference } from "@/lib/tournees/preference";
import { ActivationNotifications } from "@/app/espace/notifications";
import { abonnerTelephoneEquipe, desabonnerTelephoneEquipe } from "@/app/(app)/reglages/actions-notifications";

export const metadata: Metadata = { title: "Tournée" };

function lien(du: string, secteur?: string) {
  const p = new URLSearchParams({ du });
  if (secteur) p.set("secteur", secteur);
  return `/tournee?${p}`;
}

export default async function PageTournee({ searchParams }: PageProps<"/tournee">) {
  const utilisateur = await exigerEquipe();
  const sp = await searchParams;
  const ajd = aujourdhui();
  const secteurs = (await listerSecteurs()).sort(comparerSecteurs);
  const joursTournee = new Set(secteurs.map((s) => s.jour));

  // Par défaut : aujourd'hui si c'est un jour de tournée, sinon le prochain
  let date = typeof sp.du === "string" && estDateIso(sp.du) ? sp.du : ajd;
  if (!(typeof sp.du === "string" && estDateIso(sp.du)) && joursTournee.size > 0) {
    for (let i = 0; i < 7 && !joursTournee.has(jourSemaine(date)); i++) date = ajouterJours(ajd, i + 1);
  }

  const lundi = lundiDeLaSemaine(date);
  const [commandes, catalogue, commandesSemaine] = await Promise.all([
    listerCommandesDuJour(date),
    listerArticles({ actifsSeulement: true }),
    listerCommandes(lundi, ajouterJours(lundi, 6)),
  ]);
  // Suppléments proposés en « compléments » à la livraison (prix du catalogue)
  const supplementsCatalogue = catalogue
    .filter((a) => a.categorie === "supplement")
    .map((a) => ({ id: a.id, nom: a.nom, prixCentimes: a.prix_centimes }));
  // Clés de notification et adresse du site prêtes dès la première visite de l'équipe
  await preparerNotifications();
  const secteursDuJour = secteurs.filter(
    (s) => s.jour === jourSemaine(date) || commandes.some((c) => secteurDeLivraison(c) === s.id),
  );
  const secteurDemande = typeof sp.secteur === "string" ? sp.secteur : null;
  const secteur = secteursDuJour.find((s) => s.id === secteurDemande) ?? secteursDuJour[0];
  const joursSemaine = joursDeLaSemaine(date).filter((d) => joursTournee.has(jourSemaine(d)));

  const demarreeLe = secteur
    ? ((
        await (await clientSupabase())
          .from("tournees")
          .select("demarree_le")
          .eq("date_livraison", date)
          .eq("secteur_id", secteur.id)
          .maybeSingle()
      ).data?.demarree_le ?? null)
    : null;

  let duSecteur = secteur ? commandes.filter((c) => secteurDeLivraison(c) === secteur.id) : [];
  // Clients pas encore placés dans la tournée : rangés selon les habitudes du
  // livreur (dernière tournée organisée du secteur), les nouveaux insérés là où
  // ils allongent le moins la route ; l'ordre est enregistré (notifications comprises)
  if (secteur && duSecteur.some((c) => c.ordre_tournee === null)) {
    const supabase = await clientSupabase();
    const { data: preferee } = await supabase
      .from("tournees_preferees")
      .select("clients")
      .eq("secteur_id", secteur.id)
      .maybeSingle();
    const ordre = ordonnerSelonPreference(
      duSecteur.map((c) => ({
        id: c.id,
        clientId: c.client.id,
        position: c.client.lat !== null && c.client.lng !== null ? { lat: c.client.lat, lng: c.client.lng } : null,
        ordre: c.ordre_tournee,
      })),
      preferee?.clients ?? [],
      { lat: secteur.depart_lat, lng: secteur.depart_lng },
    );
    const { error } = await supabase.rpc("enregistrer_ordre_tournee", { p_commandes: ordre });
    if (error) console.error("Ordre de la tournée :", error.message);
    const rang = new Map(ordre.map((id, i) => [id, i]));
    duSecteur = [...duSecteur].sort((a, b) => rang.get(a.id)! - rang.get(b.id)!);
  }
  // Argent du jour, tous les secteurs livrés ce jour-là
  const encaissements = await commandesPourEncaissements(commandes);
  const dusAvant = await soldesAvant(
    duSecteur.map((c) => c.client.id),
    duSecteur.map((c) => c.id),
  );
  const arrets: ArretTournee[] = secteur
    ? duSecteur
        .map((c) => {
          const offerts = articlesOfferts(c.recompenses);
          return {
            id: c.id,
            nom: nomComplet(c.client),
            adresse: c.client.adresse,
            complement: c.client.complement_adresse,
            commune: c.client.commune,
            telephone: c.client.telephone,
            notesLivraison: c.client.notes_livraison,
            nonAimes: c.client.non_aimes,
            notesCommande: c.notes,
            position: c.client.lat !== null && c.client.lng !== null ? { lat: c.client.lat, lng: c.client.lng } : null,
            contenu: resumeLignes(c.lignes) || "Récompense seule",
            offert: offerts.length ? offerts.map((o) => `${o.quantite} × ${o.libelle}`).join(", ") : null,
            totalCentimes: totalCommande(c.lignes),
            livree: c.statut === "livree",
            livreeLe: c.livree_le,
            payee: c.payee,
            montantRecuCentimes: c.montant_recu_centimes,
            // Compléments ajoutés à la livraison : suppléments du catalogue et suppléments panier (20 € / 30 €)
            complements: c.lignes.flatMap((l) =>
              l.categorie === "supplement" && l.quantite_complement > 0
                ? [
                    {
                      articleId: l.article_id,
                      libelle: l.libelle,
                      quantite: Math.min(l.quantite_complement, l.quantite),
                      prixCentimes: l.prix_unitaire_centimes,
                    },
                  ]
                : [],
            ),
            modePaiement: c.mode_paiement === "cheque" || c.mode_paiement === "especes" ? c.mode_paiement : null,
            recuChequeCentimes: c.recu_cheque_centimes,
            recuEspecesCentimes: c.recu_especes_centimes,
            duAvantCentimes: dusAvant.get(c.client.id) ?? 0,
          };
        })
    : [];

  return (
    <>
      <EnTetePage
        titre="Tournée"
        sousTitre={
          secteur
            ? `${majuscule(formaterDate(date))} · ${secteur.nom} (${LIBELLES_CRENEAU[secteur.creneau]})`
            : majuscule(formaterDate(date))
        }
      />
      <div className="space-y-4">
        {joursSemaine.length > 1 && (
          <div className="flex gap-2" role="group" aria-label="Jour">
            {joursSemaine.map((d) => (
              <Link
                key={d}
                href={lien(d)}
                aria-current={d === date ? "page" : undefined}
                className={cx(
                  "flex min-h-11 flex-1 items-center justify-center rounded-full px-3 font-semibold ring-1",
                  d === date ? "bg-marque-700 text-white ring-marque-700" : "bg-white ring-stone-300",
                )}
              >
                {formaterDateCourte(d)}
              </Link>
            ))}
          </div>
        )}
        <APreparer
          commandes={commandesSemaine}
          titre="À préparer · la semaine"
          id="a-preparer-semaine"
          sousTitre={formaterSemaine(date)}
          repliable
        />
        {secteursDuJour.length > 1 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Secteur">
            {secteursDuJour.map((s) => (
              <Link
                key={s.id}
                href={lien(date, s.id)}
                aria-current={s.id === secteur?.id ? "page" : undefined}
                className={cx(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap ring-1",
                  s.id === secteur?.id ? "bg-marque-800 text-white ring-marque-800" : "bg-white ring-stone-300",
                )}
              >
                <PointCouleur couleur={s.couleur} />
                {s.nom}
              </Link>
            ))}
          </div>
        )}

        {secteur && (
          <APreparer
            commandes={duSecteur}
            titre={`À préparer · ${secteur.nom}`}
            id="a-preparer-secteur"
            sousTitre={`${majuscule(formaterDate(date))} (${LIBELLES_CRENEAU[secteur.creneau]})`}
            astuce={[
              "💡 Astuce du jour : chargez quelques suppléments en plus, ils partent souvent à la livraison.",
              "🍯 Une confiture de plus dans le camion, c'est un sourire de plus à la livraison !",
            ]}
          />
        )}

        {!secteur ? (
          <EtatVide>Aucun secteur n&apos;est livré ce jour-là.</EtatVide>
        ) : arrets.length === 0 ? (
          <EtatVide>
            Aucune livraison prévue pour {secteur.nom} le {formaterDate(date)}.
            {date < ajd && " (date passée)"}
          </EtatVide>
        ) : (
          <Tournee
            key={`${date}-${secteur.id}`}
            date={date}
            estAdmin={utilisateur.role === "admin"}
            secteur={{
              id: secteur.id,
              nom: secteur.nom,
              couleur: secteur.couleur,
              depart: { lat: secteur.depart_lat, lng: secteur.depart_lng, adresse: secteur.depart_adresse },
            }}
            arrets={arrets}
            supplementsCatalogue={supplementsCatalogue}
            demarreeLe={demarreeLe}
          />
        )}
        {utilisateur.role === "livreur" && (
          <ActivationNotifications
            clePublique={await clePubliqueVapid()}
            variante="compte"
            nom="Alertes de tournée"
            titre="🔔 Alertes sur ce téléphone"
            description="Une notification si un client est ajouté à votre tournée du week-end après le vendredi 20 h."
            enregistrer={abonnerTelephoneEquipe}
            supprimer={desabonnerTelephoneEquipe}
          />
        )}
        <RecapEncaissements
          commandes={encaissements}
          secteurs={secteursDuJour}
          titre={`💶 Encaissements du ${formaterDate(date)}`}
        />
      </div>
    </>
  );
}
