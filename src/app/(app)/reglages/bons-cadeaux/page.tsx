import type { Metadata } from "next";
import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { formaterPrix } from "@/lib/domaine/argent";
import { aujourdhui, formaterDateCourte } from "@/lib/domaine/dates";
import { etatBon, formaterCodeBon, LIBELLES_ETAT_BON } from "@/lib/domaine/bons-cadeaux";
import { nomComplet } from "@/lib/domaine/texte";
import { clientSupabase } from "@/lib/supabase/serveur";
import { Carte, EnTetePage, EtatVide, TitreSection } from "@/components/ui";
import { ActionsBon, CreerBon } from "./composants";

export const metadata: Metadata = { title: "Bons cadeaux" };

export default async function PageBonsCadeaux() {
  await exigerAdmin();
  const supabase = await clientSupabase();
  const { data: bons, error } = await supabase
    .from("bons_cadeaux")
    .select(
      "id, code, montant_centimes, pour, note_equipe, paye_le, annule_le, expire_le, beneficiaire_id, created_at, acheteur:clients!bons_cadeaux_acheteur_id_fkey(id, nom, prenom), beneficiaire:clients!bons_cadeaux_beneficiaire_id_fkey(id, nom, prenom)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  const jour = aujourdhui();

  return (
    <>
      <EnTetePage titre="Bons cadeaux" retour="/reglages" />
      <div className="space-y-4">
        <p className="text-stone-700">
          Un client offre un bon depuis son espace : il s&apos;ajoute à sa commande et se règle au livreur. Le bénéficiaire
          saisit le code ; le montant devient un avoir sur son compte. Pour un client sans compte, saisissez le code sur sa
          fiche.
        </p>
        <Carte aria-label="Créer un bon" className="space-y-3">
          <TitreSection>Créer un bon (déjà payé)</TitreSection>
          <CreerBon />
        </Carte>
        <Carte aria-label="Tous les bons" className="space-y-2">
          <TitreSection>Tous les bons</TitreSection>
          {!bons?.length ? (
            <EtatVide>Aucun bon pour l&apos;instant.</EtatVide>
          ) : (
            <ul className="divide-y divide-stone-100">
              {bons.map((b) => {
                const etat = etatBon(b, jour);
                return (
                  <li key={b.id} className="py-3">
                    <p className="font-semibold">
                      {formaterPrix(b.montant_centimes)} · <span className="font-mono tracking-wider">{formaterCodeBon(b.code)}</span> ·{" "}
                      {LIBELLES_ETAT_BON[etat]}
                    </p>
                    <p className="text-sm text-stone-700">
                      {b.acheteur ? (
                        <>
                          Offert par{" "}
                          <Link href={`/clients/${b.acheteur.id}`} className="underline">
                            {nomComplet(b.acheteur)}
                          </Link>
                        </>
                      ) : (
                        "Créé par l'équipe"
                      )}
                      {b.pour && ` pour ${b.pour}`} · le {formaterDateCourte(b.created_at.slice(0, 10))}
                      {b.beneficiaire && (
                        <>
                          {" "}
                          · utilisé par{" "}
                          <Link href={`/clients/${b.beneficiaire.id}`} className="underline">
                            {nomComplet(b.beneficiaire)}
                          </Link>
                        </>
                      )}
                      {b.note_equipe && ` · ${b.note_equipe}`}
                    </p>
                    {etat !== "annule" && <ActionsBon id={b.id} paye={b.paye_le !== null} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Carte>
      </div>
    </>
  );
}
