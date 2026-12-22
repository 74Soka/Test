import type { Metadata } from "next";
import { exigerClientRelie } from "@/lib/auth";
import { aujourdhui, formaterDate } from "@/lib/domaine/dates";
import { formaterPrix } from "@/lib/domaine/argent";
import { etatBon, formaterCodeBon, LIBELLES_ETAT_BON } from "@/lib/domaine/bons-cadeaux";
import { origineDuSite } from "@/lib/site";
import { clientSupabase } from "@/lib/supabase/serveur";
import { Carte, EnTetePage, LienBouton, TitreSection } from "@/components/ui";
import { OffrirBon, UtiliserCode } from "./formulaires";

export const metadata: Metadata = { title: "Bon cadeau" };


export default async function PageBonCadeau() {
  const { situation } = await exigerClientRelie();
  const supabase = await clientSupabase();
  const [{ data: bons, error }, site] = await Promise.all([
    supabase
      .from("bons_cadeaux")
      .select("id, code, montant_centimes, pour, paye_le, annule_le, beneficiaire_id, acheteur_id, expire_le, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    origineDuSite(),
  ]);
  if (error) throw new Error(error.message);
  const offerts = (bons ?? []).filter((b) => b.acheteur_id === situation.client_id);
  const recus = (bons ?? []).filter((b) => b.beneficiaire_id === situation.client_id);
  const jour = aujourdhui();

  return (
    <>
      <EnTetePage titre="Bon cadeau" retour="/espace" />
      <div className="space-y-4">
        <Carte aria-label="Offrir un bon cadeau" className="space-y-3">
          <TitreSection>🎁 Offrir un bon cadeau</TitreSection>
          <p className="text-stone-700">
            Faites découvrir nos paniers : la personne reçoit un code, et le montant est déduit de ses livraisons.
            Valable 1 an.
          </p>
          <p className="text-sm text-stone-600">
            Le bon s&apos;ajoute à votre commande à venir : vous le réglez au livreur avec votre panier.
          </p>
          <OffrirBon site={site} />
          {!situation.commande_id && situation.commandes_ouvertes && situation.prochaine_livraison && (
            <LienBouton href="/espace/commander" variante="secondaire" className="w-full">
              Pas encore de commande ? Commander
            </LienBouton>
          )}
        </Carte>

        <Carte aria-label="J'ai reçu un bon" className="space-y-3">
          <TitreSection>J&apos;ai reçu un bon</TitreSection>
          <UtiliserCode />
          {recus.length > 0 && (
            <ul className="space-y-1 text-stone-700">
              {recus.map((b) => (
                <li key={b.id}>
                  {formaterPrix(b.montant_centimes)} · code {formaterCodeBon(b.code)} ·{" "}
                  {b.paye_le ? "ajouté à votre compte" : "ajouté dès qu'il sera réglé"}
                </li>
              ))}
            </ul>
          )}
        </Carte>

        {offerts.length > 0 && (
          <Carte aria-label="Mes bons offerts" className="space-y-2">
            <TitreSection>Mes bons offerts</TitreSection>
            <ul className="divide-y divide-stone-100">
              {offerts.map((b) => (
                <li key={b.id} className="py-2">
                  <p className="font-semibold">
                    {formaterPrix(b.montant_centimes)} pour {b.pour} ·{" "}
                    <span className="font-mono tracking-wider">{formaterCodeBon(b.code)}</span>
                  </p>
                  <p className="text-sm text-stone-600">
                    {LIBELLES_ETAT_BON[etatBon(b, jour)]} · offert le {formaterDate(b.created_at.slice(0, 10))}
                  </p>
                </li>
              ))}
            </ul>
          </Carte>
        )}
      </div>
    </>
  );
}
