import type { Metadata } from "next";
import { exigerClientRelie } from "@/lib/auth";
import { lireCommandeHabituelle } from "@/lib/commande-habituelle";
import { aujourdhui, formaterDate, majuscule } from "@/lib/domaine/dates";
import { absenceLe, proposableEnHabituelle } from "@/lib/domaine/habituelle";
import { lireCatalogue } from "@/lib/espace-client";
import { Carte, EnTetePage, TitreSection } from "@/components/ui";
import { BoutonArreter } from "@/components/habituelle/bouton-arreter";
import { FormulaireHabituelle } from "@/components/habituelle/formulaire-habituelle";
import { MessageSansEngagement } from "@/components/habituelle/message-sans-engagement";
import { SauterProchainPanier, Vacances } from "@/components/habituelle/absences";

export const metadata: Metadata = { title: "Ma commande habituelle" };

export default async function PageCommandeHabituelle() {
  const { situation } = await exigerClientRelie();
  const [catalogue, habituelle] = await Promise.all([lireCatalogue(), lireCommandeHabituelle(situation.client_id)]);
  const articles = catalogue.filter(proposableEnHabituelle);
  const active = habituelle.existe && habituelle.actif;
  const initial = habituelle.existe
    ? Object.fromEntries(habituelle.lignes.filter((l) => l.actif).map((l) => [l.article_id, l.quantite]))
    : {};

  return (
    <>
      <EnTetePage titre="Ma commande habituelle" retour="/espace" />
      <div className="space-y-4">
        <MessageSansEngagement />

        {active && habituelle.existe && (
          <Carte aria-label="Mes prochains paniers" className="space-y-3">
            <TitreSection>Mes prochains paniers</TitreSection>
            {habituelle.prochaineDate && habituelle.dejaCommandee ? (
              <p className="text-stone-800">
                Vous avez déjà commandé pour le <strong>{formaterDate(habituelle.prochaineDate)}</strong> : nous gardons
                cette commande, votre panier habituel reprend ensuite tout seul.
              </p>
            ) : (
              <>
                {habituelle.prochaineDate && !absenceLe(habituelle.absences, habituelle.prochaineDate) && (
                  <p className="text-stone-800">
                    Prochain panier commandé tout seul :{" "}
                    <strong>{majuscule(formaterDate(habituelle.prochaineDate))}</strong> (vous pourrez le modifier
                    jusqu&apos;au vendredi 12 h).
                  </p>
                )}
                <SauterProchainPanier
                  clientId={null}
                  prochaineDate={habituelle.prochaineDate}
                  absences={habituelle.absences}
                />
              </>
            )}
          </Carte>
        )}

        {active && habituelle.existe && (
          <Carte aria-label="Je pars en vacances" id="vacances" className="space-y-3">
            <TitreSection>Je pars en vacances</TitreSection>
            <Vacances clientId={null} absences={habituelle.absences} aujourdhui={aujourdhui()} />
          </Carte>
        )}

        <Carte aria-label="Mon panier chaque semaine" className="space-y-3">
          <TitreSection>Mon panier chaque semaine</TitreSection>
          <FormulaireHabituelle clientId={null} articles={articles} initial={initial} dejaActive={active} apres="/espace?habituelle=ok" />
        </Carte>

        {active && <BoutonArreter clientId={null} apres="/espace" />}
      </div>
    </>
  );
}
