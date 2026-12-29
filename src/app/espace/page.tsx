import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerClient } from "@/lib/auth";
import { seDeconnecter } from "@/app/connexion/actions";
import { aujourdhui, formaterDate, formaterEcheance, lundiDeLaSemaine, majuscule } from "@/lib/domaine/dates";
import { formaterPrix } from "@/lib/domaine/argent";
import { pluriel, prochaineRecompense } from "@/lib/domaine/fidelite";
import { LIBELLES_CRENEAU, libelleSecteur } from "@/lib/domaine/secteurs";
import {
  lireCatalogue,
  lireMonSolde,
  lireCommandeClient,
  lireComposition,
  lireMaFidelite,
  lireMonInscription,
  lireRecompensesProposees,
  livraisonSansAvis,
} from "@/lib/espace-client";
import { GrilleTampons } from "@/components/grille-tampons";
import { Bouton, Carte, EnTetePage, LienBouton, MessageErreur, MessageInfo } from "@/components/ui";
import { clePubliqueVapid } from "@/lib/notifications";
import { BoutonAnnuler } from "./bouton-annuler";
import { ActivationNotifications } from "./notifications";
import { CompositionPaniers, RecapCommande } from "./composants";
import { RecetteSemaine } from "@/components/recette-semaine";
import { ListeSupplements } from "@/components/supplements";
import { lirePaniersPublics } from "@/lib/paniers-publics";
import { lireCommandeHabituelle, lireRemplacementsEnAttente } from "@/lib/commande-habituelle";
import { absenceLe } from "@/lib/domaine/habituelle";
import { SauterProchainPanier } from "@/components/habituelle/absences";
import { CarteRemplacement } from "@/components/habituelle/carte-remplacement";
import { lirePhotoRecente } from "@/lib/photos-livraison";
import { PhotoLivraison } from "@/components/photo-livraison";

export const metadata: Metadata = { title: "Mon espace" };

export default async function PageEspace({ searchParams }: PageProps<"/espace">) {
  const { situation, utilisateur } = await exigerClient();
  if (situation.etat === "nouveau") redirect("/espace/bienvenue");
  const sp = await searchParams;

  if (situation.etat === "en_attente" || situation.etat === "refusee") {
    const [catalogue, composition, inscription, publics] = await Promise.all([
      lireCatalogue(),
      lireComposition(lundiDeLaSemaine(aujourdhui())),
      lireMonInscription(),
      lirePaniersPublics().catch(() => null),
    ]);
    return (
      <>
        <EnTetePage titre={`Bonjour ${inscription?.prenom || ""}`.trim()} sousTitre={utilisateur.email ?? undefined} />
        <div className="space-y-4">
          {situation.etat === "en_attente" ? (
            <MessageInfo>
              <p className="font-semibold">Inscription reçue, merci !</p>
              <p>
                Nous vérifions que votre adresse est dans nos secteurs de livraison, puis nous activons votre compte. Vous
                pourrez alors commander directement ici.
              </p>
            </MessageInfo>
          ) : (
            <MessageErreur>Votre inscription n&apos;a pas pu être acceptée. Contactez-nous pour en savoir plus.</MessageErreur>
          )}
          <CompositionPaniers
            paniers={catalogue.filter((a) => a.categorie === "panier")}
            contenus={composition.contenus}
            sousTitre={composition.semaine ? `Semaine du ${formaterDate(composition.semaine)}` : undefined}
          />
          {publics && <ListeSupplements supplements={publics.supplements} />}
          {publics?.recette && (
            <RecetteSemaine recette={publics.recette} paniers={publics.paniers} supplements={publics.supplements} />
          )}
          {publics?.recette_sucree && (
            <RecetteSemaine recette={publics.recette_sucree} paniers={publics.paniers} supplements={publics.supplements} sorte="sucree" />
          )}
          {situation.etat === "en_attente" && (
            <LienBouton href="/espace/bienvenue" variante="secondaire" className="w-full">
              Modifier mes informations
            </LienBouton>
          )}
          <form action={seDeconnecter}>
            <Bouton type="submit" variante="secondaire" className="w-full">
              Se déconnecter
            </Bouton>
          </form>
        </div>
      </>
    );
  }
  if (situation.etat !== "client") redirect("/");

  const date = situation.prochaine_livraison;
  const [
    catalogue,
    composition,
    commande,
    fidelite,
    recompenses,
    clePublique,
    sansAvis,
    monSolde,
    publics,
    habituelle,
    remplacements,
  ] = await Promise.all([
    lireCatalogue(),
    lireComposition(lundiDeLaSemaine(date ?? aujourdhui())),
    situation.commande_id ? lireCommandeClient(situation.commande_id) : Promise.resolve(null),
    lireMaFidelite(),
    lireRecompensesProposees(),
    clePubliqueVapid(),
    livraisonSansAvis(),
    lireMonSolde(),
    lirePaniersPublics().catch(() => null),
    lireCommandeHabituelle(situation.client_id),
    lireRemplacementsEnAttente(situation.client_id),
  ]);
  const habituelleActive = habituelle.existe && habituelle.actif;
  // Photo du panier déposé (montrée 3 jours sur l'accueil)
  const photoAccueil = await lirePhotoRecente(3);
  const suivante = prochaineRecompense(fidelite.solde, fidelite.niveau, recompenses);
  const peutCommander = situation.actif && situation.commandes_ouvertes && date !== null;

  return (
    <>
      <EnTetePage
        titre={`Bonjour ${situation.prenom || situation.nom}`}
        sousTitre={situation.secteur ? libelleSecteur(situation.secteur) : undefined}
        action={
          <>
            <Link
              href="/espace/compte"
              aria-label="Mon compte"
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-marque-800 ring-1 ring-marque-200 hover:bg-marque-50"
            >
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
              </svg>
            </Link>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="Frais et Français" width={48} height={48} className="shrink-0" />
          </>
        }
      />
      <div className="space-y-4">
        {sp.commande === "ok" && (
          <div role="status" className="rounded-2xl bg-feuille-50 px-4 py-3 font-medium text-feuille-900 ring-1 ring-feuille-600/30">
            ✅ Commande enregistrée. Merci !
          </div>
        )}
        {sp.habituelle === "ok" && (
          <div role="status" className="rounded-2xl bg-feuille-50 px-4 py-3 font-medium text-feuille-900 ring-1 ring-feuille-600/30">
            ✅ C&apos;est noté : votre panier arrivera chaque semaine, vous n&apos;avez plus rien à faire.
          </div>
        )}
        {remplacements.map((r) => (
          <CarteRemplacement key={r.id} {...r} />
        ))}
        {situation.message_clients && <MessageInfo>{situation.message_clients}</MessageInfo>}
        {monSolde > 0 && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 font-medium text-amber-900 ring-1 ring-amber-200">
            Reste à régler : {formaterPrix(monSolde)}. Il sera ajouté à votre prochaine livraison.{" "}
            <Link href="/espace/compte" className="underline">
              Voir mon solde
            </Link>
          </p>
        )}
        {monSolde < 0 && (
          <p className="rounded-2xl bg-feuille-50 px-4 py-3 font-medium text-feuille-900 ring-1 ring-feuille-600/30">
            Vous avez un avoir de {formaterPrix(-monSolde)}, déduit de votre prochaine livraison.{" "}
            <Link href="/espace/compte" className="underline">
              Voir mon solde
            </Link>
          </p>
        )}
        {photoAccueil && (
          <Carte aria-label="Votre panier est déposé" className="space-y-2">
            <p className="font-titre text-xl text-marque-800">📸 Votre panier est déposé !</p>
            <PhotoLivraison lien={photoAccueil.lien} legende="Nous sommes passés : il vous attend devant chez vous." />
          </Carte>
        )}
        {sansAvis && (
          <Link
            href={`/espace/avis/${sansAvis.id}`}
            className="flex min-h-14 items-center justify-between gap-3 rounded-3xl bg-peche-50 px-4 py-3 font-semibold text-peche-900 ring-1 ring-peche-600/30"
          >
            <span>🧡 Comment était votre panier du {formaterDate(sansAvis.date_livraison)} ? Donnez votre avis</span>
            <span aria-hidden>›</span>
          </Link>
        )}
        {!situation.actif && (
          <MessageErreur>Votre compte est suspendu pour le moment : contactez-nous pour commander.</MessageErreur>
        )}

        <Carte aria-label="Prochaine livraison" className="space-y-3">
          <p className="text-sm font-bold tracking-wide text-peche-700 uppercase">Prochaine livraison</p>
          {date ? (
            <>
              <p className="font-titre text-2xl leading-tight text-marque-800">
                {majuscule(formaterDate(date))}{" "}
                <span className="font-sans text-lg font-semibold text-stone-600">({LIBELLES_CRENEAU[situation.creneau]})</span>
              </p>
              {situation.cloture && (
                <p className="text-stone-700">
                  Commandes et modifications jusqu&apos;au <strong>{formaterEcheance(situation.cloture)}</strong>.
                </p>
              )}
            </>
          ) : (
            <p className="text-stone-700">Aucune livraison n&apos;est prévue prochainement pour votre secteur.</p>
          )}

          {commande ? (
            <>
              <p className="font-semibold text-marque-800">Votre commande</p>
              {commande.automatique && (
                <p className="text-sm font-medium text-feuille-800">🔁 Commandée toute seule : c&apos;est votre commande habituelle.</p>
              )}
              <RecapCommande commande={commande} soldeCompte={monSolde} />
              {peutCommander && (
                <div className="grid gap-2">
                  <LienBouton href="/espace/commander" taille="grand" className="w-full">
                    {commande.automatique ? "Modifier cette semaine" : "Modifier ma commande"}
                  </LienBouton>
                  {commande.automatique ? (
                    <BoutonAnnuler
                      commandeId={commande.id}
                      libelle="Pas de panier cette semaine"
                      confirmation="Pas de panier cette semaine ? Votre commande habituelle reprendra la semaine suivante."
                    />
                  ) : (
                    <BoutonAnnuler commandeId={commande.id} />
                  )}
                </div>
              )}
            </>
          ) : peutCommander ? (
            <LienBouton href="/espace/commander" taille="grand" className="w-full">
              Commander
            </LienBouton>
          ) : (
            situation.actif &&
            !situation.commandes_ouvertes && (
              <p className="text-stone-700">Les commandes en ligne sont fermées pour le moment.</p>
            )
          )}
        </Carte>

        {situation.actif &&
          (habituelleActive && habituelle.existe ? (
            <Carte aria-label="Ma commande habituelle" className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-titre text-xl text-feuille-800">✓ Panier chaque semaine</p>
                <Link href="/espace/habituelle" className="text-sm font-semibold text-marque-800 underline">
                  Modifier
                </Link>
              </div>
              {habituelle.prochaineDate && habituelle.dejaCommandee ? (
                <p className="text-stone-700">
                  Vous avez déjà commandé pour le <strong>{formaterDate(habituelle.prochaineDate)}</strong> : nous gardons
                  cette commande, votre panier habituel reprend ensuite tout seul.
                </p>
              ) : (
                <>
                  {habituelle.prochaineDate && !absenceLe(habituelle.absences, habituelle.prochaineDate) && (
                    <p className="text-stone-700">
                      Le suivant est commandé tout seul pour le <strong>{formaterDate(habituelle.prochaineDate)}</strong>.
                    </p>
                  )}
                  <SauterProchainPanier
                    clientId={null}
                    prochaineDate={habituelle.prochaineDate}
                    absences={habituelle.absences}
                  />
                </>
              )}
              <LienBouton href="/espace/habituelle#vacances" variante="secondaire" className="w-full">
                Je pars en vacances
              </LienBouton>
            </Carte>
          ) : (
            <Carte aria-label="Commande habituelle" className="space-y-2">
              <p className="font-titre text-xl text-marque-800">🔁 Votre panier chaque semaine, sans y penser</p>
              <p className="text-stone-700">
                Choisissez une fois votre panier : il arrive chaque semaine. Cela ne vous engage en rien, vous pouvez
                sauter une semaine en un clic.
              </p>
              <LienBouton href="/espace/habituelle" className="w-full">
                Découvrir la commande habituelle
              </LienBouton>
            </Carte>
          ))}

        {/* Proposé à tous tant que ce téléphone n'est pas abonné (disparaît une fois activé) */}
        <ActivationNotifications clePublique={clePublique} variante="accueil" />

        <CompositionPaniers
          paniers={catalogue.filter((a) => a.categorie === "panier")}
          contenus={composition.contenus}
          sousTitre={
            composition.semaine && !composition.exacte ? `Semaine du ${formaterDate(composition.semaine)}` : undefined
          }
        />
        {publics && <ListeSupplements supplements={publics.supplements} />}
        {(publics?.recette || publics?.recette_sucree) && (
          <div className="space-y-2">
            {publics.recette && (
              <RecetteSemaine recette={publics.recette} paniers={publics.paniers} supplements={publics.supplements} />
            )}
            {publics.recette_sucree && (
              <RecetteSemaine recette={publics.recette_sucree} paniers={publics.paniers} supplements={publics.supplements} sorte="sucree" />
            )}
            <Link
              href="/espace/recettes"
              className="flex min-h-12 items-center justify-between rounded-2xl px-4 font-semibold text-marque-800 hover:bg-marque-50"
            >
              <span>📖 Toutes nos recettes</span>
              <span aria-hidden>›</span>
            </Link>
          </div>
        )}

        <Link
          href="/espace/bon-cadeau"
          className="flex min-h-14 items-center justify-between gap-3 rounded-3xl bg-white px-4 py-3 font-semibold text-marque-800 ring-1 ring-marque-600/20"
        >
          <span>🎁 Offrir un bon cadeau, ou utiliser un code reçu</span>
          <span aria-hidden>›</span>
        </Link>

        <Carte aria-label="Ma fidélité" className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-titre text-xl text-marque-800">{pluriel(fidelite.solde, "graine")}</p>
            <Link href="/espace/fidelite" className="text-sm font-semibold text-marque-800 underline">
              Ma carte
            </Link>
          </div>
          <GrilleTampons solde={fidelite.solde} />
          {suivante && (
            <p className="text-stone-700">
              Encore {pluriel(suivante.manque, "graine")} pour « {suivante.recompense.nom} ».
            </p>
          )}
        </Carte>
      </div>
    </>
  );
}
