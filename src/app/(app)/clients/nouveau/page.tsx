import type { Metadata } from "next";
import { lireProduitsDesPaniers } from "@/lib/non-aimes";
import { exigerAdmin } from "@/lib/auth";
import { listerClients, listerSecteurs } from "@/lib/donnees";
import { aujourdhui } from "@/lib/domaine/dates";
import { EnTetePage } from "@/components/ui";
import { FormulaireClient } from "../formulaire-client";

export const metadata: Metadata = { title: "Nouveau client" };

export default async function PageNouveauClient() {
  await exigerAdmin();
  const [secteurs, clients, produits] = await Promise.all([listerSecteurs(), listerClients(), lireProduitsDesPaniers()]);

  return (
    <>
      <EnTetePage titre="Nouveau client" retour="/clients" />
      <FormulaireClient
        secteurs={secteurs}
        clients={clients}
        produits={produits}
        initial={{
          nom: "",
          prenom: "",
          telephone: "",
          email: "",
          adresse: undefined as never,
          complementAdresse: "",
          notesLivraison: "",
          secteurId: "",
          parrainId: null,
          dateInscription: aujourdhui(),
        }}
      />
    </>
  );
}
