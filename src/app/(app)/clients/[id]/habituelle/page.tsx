import type { Metadata } from "next";
import { exigerAdmin } from "@/lib/auth";
import { lireCommandeHabituelle } from "@/lib/commande-habituelle";
import { lireClient, listerArticles } from "@/lib/donnees";
import { aujourdhui } from "@/lib/domaine/dates";
import { proposableEnHabituelle } from "@/lib/domaine/habituelle";
import { nomComplet } from "@/lib/domaine/texte";
import { Carte, EnTetePage, TitreSection } from "@/components/ui";
import { BoutonArreter } from "@/components/habituelle/bouton-arreter";
import { FormulaireHabituelle } from "@/components/habituelle/formulaire-habituelle";
import { SauterProchainPanier, Vacances } from "@/components/habituelle/absences";

export const metadata: Metadata = { title: "Commande habituelle" };

export default async function PageHabituelleClient({ params }: PageProps<"/clients/[id]/habituelle">) {
  await exigerAdmin();
  const { id } = await params;
  const [{ client }, articles, habituelle] = await Promise.all([
    lireClient(id),
    listerArticles({ actifsSeulement: true }),
    lireCommandeHabituelle(id),
  ]);
  const active = habituelle.existe && habituelle.actif;
  const initial = habituelle.existe
    ? Object.fromEntries(habituelle.lignes.filter((l) => l.actif).map((l) => [l.article_id, l.quantite]))
    : {};

  return (
    <>
      <EnTetePage titre="Commande habituelle" sousTitre={nomComplet(client)} retour={`/clients/${id}`} />
      <div className="space-y-4">
        <p className="text-stone-700">
          Chaque dimanche à 18 h, la commande de la semaine suivante est créée toute seule (jour du secteur du client).
          Le client peut la modifier ou l&apos;annuler jusqu&apos;à la clôture.
        </p>
        {active && habituelle.existe && (
          <Carte aria-label="Absences" className="space-y-3">
            <TitreSection>Absences</TitreSection>
            <SauterProchainPanier clientId={id} prochaineDate={habituelle.prochaineDate} absences={habituelle.absences} />
            <Vacances clientId={id} absences={habituelle.absences} aujourdhui={aujourdhui()} />
          </Carte>
        )}
        <Carte aria-label="Panier chaque semaine" className="space-y-3">
          <TitreSection>Panier chaque semaine</TitreSection>
          <FormulaireHabituelle
            clientId={id}
            articles={articles.filter(proposableEnHabituelle)}
            initial={initial}
            dejaActive={active}
            apres={`/clients/${id}`}
          />
        </Carte>
        {active && <BoutonArreter clientId={id} apres={`/clients/${id}`} />}
      </div>
    </>
  );
}
