"use client";

import { useState, useTransition } from "react";
import { enregistrerArticle, supprimerArticle, type DonneesArticle } from "./actions";
import { Bouton, Champ, MessageErreur, Selection, cx } from "@/components/ui";
import { VignetteProduit } from "@/components/vignette-produit";
import { PHOTOS_PRODUITS } from "@/lib/domaine/photos";
import type { Resultat } from "@/lib/erreurs";

export function FormulaireArticle({ id, initial }: { id?: string; initial?: DonneesArticle }) {
  const vide: DonneesArticle = {
    nom: "",
    categorie: "supplement",
    prix: "",
    tampons: "0",
    misEnAvant: false,
    image: null,
  };
  const [donnees, setDonnees] = useState<DonneesArticle>(initial ?? vide);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [enCours, demarrer] = useTransition();
  const champs = resultat && !resultat.ok ? (resultat.champs ?? {}) : {};

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        demarrer(async () => {
          const r = await enregistrerArticle(donnees, id);
          setResultat(r);
          if (r.ok) setDonnees(vide);
        });
      }}
    >
      {resultat && !resultat.ok && <MessageErreur>{resultat.erreur}</MessageErreur>}
      {resultat?.ok && <p className="font-medium text-feuille-700">Article ajouté.</p>}
      <fieldset>
        <legend className="mb-1.5 font-medium text-stone-800">Type</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["panier", "supplement"] as const).map((c) => (
            <label
              key={c}
              className={cx(
                "flex min-h-12 cursor-pointer items-center justify-center rounded-xl font-semibold ring-1",
                donnees.categorie === c ? "bg-marque-700 text-white ring-marque-700" : "bg-white ring-stone-300",
              )}
            >
              <input
                type="radio"
                name="categorie"
                className="sr-only"
                checked={donnees.categorie === c}
                onChange={() => setDonnees({ ...donnees, categorie: c })}
              />
              {c === "panier" ? "Panier" : "Supplément"}
            </label>
          ))}
        </div>
      </fieldset>
      <Champ
        label="Nom"
        name="nom"
        value={donnees.nom}
        onChange={(e) => setDonnees({ ...donnees, nom: e.target.value })}
        erreur={champs.nom}
        placeholder={donnees.categorie === "panier" ? "Ex. Panier 30 €" : "Ex. Œufs (boîte de 6)"}
        required
      />
      <Champ
        label="Prix (€)"
        name="prix"
        inputMode="decimal"
        value={donnees.prix}
        onChange={(e) => setDonnees({ ...donnees, prix: e.target.value })}
        erreur={champs.prix}
        placeholder="5"
        required
        aide={
          id
            ? "Le nouveau prix s'applique aux prochaines commandes ; les commandes déjà saisies gardent leur prix."
            : undefined
        }
      />
      <Champ
        label="Graines de fidélité gagnées (par unité livrée)"
        name="tampons"
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        value={donnees.tampons ?? "0"}
        onChange={(e) => setDonnees({ ...donnees, tampons: e.target.value })}
        erreur={champs.tampons}
        aide="Ex. 1 pour le Panier 30 €, 2 pour le Panier 50 €, 0 pour un supplément."
      />
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <Selection
            label="Photo (facultatif)"
            name="image"
            value={donnees.image ?? ""}
            onChange={(e) => setDonnees({ ...donnees, image: e.target.value || null })}
            erreur={champs.image}
          >
            <option value="">Pas de photo</option>
            {PHOTOS_PRODUITS.map((p) => (
              <option key={p.chemin} value={p.chemin}>
                {p.libelle}
              </option>
            ))}
          </Selection>
        </div>
        <VignetteProduit image={donnees.image} nom={donnees.nom} className="mb-0.5" />
      </div>
      {donnees.categorie === "supplement" && (
        <label className="flex min-h-12 cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="horsRecompenses"
            checked={donnees.horsRecompenses ?? false}
            onChange={(e) => setDonnees({ ...donnees, horsRecompenses: e.target.checked })}
            className="mt-1 size-6 shrink-0 accent-marque-700"
          />
          <span>
            <span className="block font-medium">Pas en cadeau avec les graines</span>
            <span className="block text-sm text-stone-600">
              Ne peut pas être choisi comme supplément offert d&apos;une récompense (ex. coffret de Noël).
            </span>
          </span>
        </label>
      )}
      {donnees.categorie === "supplement" && (
        <label className="flex min-h-12 cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="misEnAvant"
            checked={donnees.misEnAvant ?? false}
            onChange={(e) => setDonnees({ ...donnees, misEnAvant: e.target.checked })}
            className="mt-1 size-6 shrink-0 accent-marque-700"
          />
          <span>
            <span className="block font-medium">Mettre en avant</span>
            <span className="block text-sm text-stone-600">
              En tête des suppléments dans les commandes, légèrement surligné en rouge (ex. coffret de Noël).
            </span>
          </span>
        </label>
      )}
      <Bouton type="submit" className="w-full" disabled={enCours}>
        {enCours ? "Enregistrement…" : id ? "Enregistrer" : "Ajouter au catalogue"}
      </Bouton>
      {id && (
        <Bouton
          variante="discret"
          className="w-full text-red-700"
          disabled={enCours}
          onClick={() => {
            if (confirm("Supprimer définitivement cet article du catalogue ?")) {
              demarrer(async () => setResultat(await supprimerArticle(id)));
            }
          }}
        >
          Supprimer l&apos;article
        </Bouton>
      )}
    </form>
  );
}
