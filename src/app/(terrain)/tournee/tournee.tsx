"use client";

import { PastilleNonAimes } from "@/components/champ-non-aimes";
import { BandeauDu } from "@/components/bandeau-du";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  demarrerTournee,
  enregistrerOrdre,
  marquerLivraison,
  modifierComplement,
  modifierSupplementPanier,
  optimiserTournee,
} from "./actions";
import { Compteur } from "@/components/compteur";
import { CarteTournee } from "@/components/carte-tournee";
import { Bouton, Carte, Champ, LienExterneBouton, MessageErreur, MessageInfo, Selection, cx } from "@/components/ui";
import { centimesVersSaisie, formaterPrix, saisieVersCentimes } from "@/lib/domaine/argent";
import { formaterTelephone } from "@/lib/domaine/telephone";
import {
  ajouterALaFile,
  ecrireFile,
  lireFile,
  viderFile,
  type ActionLivraison,
  type ModePaiement,
} from "@/lib/tournees/file-attente";
import { longueurTrajet } from "@/lib/tournees/geo";
import {
  cleDuTrajet,
  lireTrajetMemorise,
  memoriserTrajet,
  pointsDeLaCle,
  tempsEntreArrets,
  type ResultatTrajet,
} from "@/lib/tournees/trajet";
import type { Troncon } from "@/lib/tournees/types";
import {
  formaterDistance,
  formaterDuree,
  lienGoogleMaps,
  lienTourneeGoogleMaps,
  lienWaze,
} from "@/lib/tournees/navigation";
import { PhotoDepot } from "./photo-depot";

export type ArretTournee = {
  id: string;
  nom: string;
  adresse: string;
  complement: string | null;
  commune: string;
  telephone: string | null;
  notesLivraison: string | null;
  /** « Ce que je n'aime pas » du client */
  nonAimes?: string[];
  notesCommande: string | null;
  position: { lat: number; lng: number } | null;
  contenu: string;
  offert: string | null;
  totalCentimes: number;
  livree: boolean;
  livreeLe: string | null;
  /** Payée à la livraison (null : pas encore livrée) */
  payee: boolean | null;
  /** Ce que le client devait déjà (+) ou son avoir (−), sans cette commande */
  duAvantCentimes: number;
  /** « Livré et payé » : montant reçu et mode, si le livreur les a saisis */
  montantRecuCentimes: number | null;
  modePaiement: ModePaiement | null;
  /** « Livré et payé » en deux lignes : reçu en chèque et en espèces (null : livraisons notées avant) */
  recuChequeCentimes?: number | null;
  recuEspecesCentimes?: number | null;
  /** Compléments ajoutés à la livraison (le livreur ne retire que ceux-là) */
  /** articleId vide : supplément panier (20 € ou 30 €, hors catalogue) */
  complements: { articleId: string | null; libelle: string; quantite: number; prixCentimes: number }[];
};

export type SupplementCatalogue = { id: string; nom: string; prixCentimes: number };

/** Supplément panier vendu à la livraison (hors catalogue) : 20 € ou 30 € */
const SUPPLEMENTS_PANIER = [2000, 3000] as const;
const CHOIX_PANIER = "panier:";

/**
 * « Compléments » à la livraison : le livreur ajoute des suppléments du
 * catalogue (prix du catalogue) ; la commande et le montant à encaisser
 * suivent. Il ne peut retirer que ce qu'il a ajouté, jamais ce qui était commandé.
 */
function Complements({ arret, catalogue }: { arret: ArretTournee; catalogue: SupplementCatalogue[] }) {
  const [choix, setChoix] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  // articleId vide : supplément panier, identifié par son prix
  const modifier = (articleId: string | null, ecart: number, prixCentimes?: number) =>
    demarrer(async () => {
      setErreur(null);
      const r = articleId
        ? await modifierComplement(arret.id, articleId, ecart)
        : await modifierSupplementPanier(arret.id, prixCentimes ?? 0, ecart);
      if (!r.ok) setErreur(r.erreur);
      else if (ecart > 0) setChoix("");
    });
  const prixPanier = choix.startsWith(CHOIX_PANIER) ? Number(choix.slice(CHOIX_PANIER.length)) : null;
  const choisi =
    prixPanier !== null
      ? { id: null, nom: `Supplément panier ${prixPanier / 100} €`, prixCentimes: prixPanier }
      : catalogue.find((s) => s.id === choix);
  return (
    <details className="mt-2 rounded-xl bg-stone-50 ring-1 ring-stone-200">
      <summary className="flex min-h-12 cursor-pointer items-center px-3 font-semibold text-marque-800">
        ➕ Compléments{arret.complements.length > 0 ? ` (${arret.complements.reduce((n, s) => n + s.quantite, 0)})` : ""}
      </summary>
      <div role="group" aria-label={`Compléments de ${arret.nom}`} className="space-y-3 px-3 pb-3">
        {arret.complements.length > 0 && (
          <ul aria-label="Ajoutés à la livraison" className="divide-y divide-stone-200">
            {arret.complements.map((s) => (
              <li key={s.articleId ?? s.libelle} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0">
                  <span className="block font-medium">{s.libelle}</span>
                  <span className="block text-sm text-stone-600">
                    {formaterPrix(s.prixCentimes)} l&apos;unité · ajouté à la livraison
                  </span>
                </span>
                <Compteur
                  valeur={s.quantite}
                  libelle={s.libelle}
                  onChange={(v) => !enCours && v !== s.quantite && modifier(s.articleId, v - s.quantite, s.prixCentimes)}
                />
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-[1fr_auto] items-end gap-2">
          <Selection
            label="Ajouter un supplément"
            name={`complement-${arret.id}`}
            value={choix}
            onChange={(e) => setChoix(e.target.value)}
          >
            <option value="">Choisir…</option>
            {SUPPLEMENTS_PANIER.map((prix) => (
              <option key={prix} value={`${CHOIX_PANIER}${prix}`}>
                🧺 Supplément panier · {formaterPrix(prix)}
              </option>
            ))}
            {catalogue.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nom} · {formaterPrix(s.prixCentimes)}
              </option>
            ))}
          </Selection>
          <Bouton disabled={!choisi || enCours} onClick={() => choisi && modifier(choisi.id, 1, choisi.prixCentimes)}>
            {enCours ? "…" : "Ajouter"}
          </Bouton>
        </div>
        {choisi && (
          <p className="text-sm text-stone-600">
            {choisi.nom} : {formaterPrix(choisi.prixCentimes)}, ajouté à la commande et au montant à encaisser.
          </p>
        )}
        <p className="text-sm text-stone-600">
          Les paniers et suppléments commandés par le client ne se modifient pas ici.
        </p>
        {erreur && <MessageErreur>{erreur}</MessageErreur>}
      </div>
    </details>
  );
}

type EtatLivraison = {
  livree: boolean;
  heure: string | null;
  payee: boolean | null;
  montant?: number | null;
  mode?: ModePaiement | null;
  cheque?: number | null;
  especes?: number | null;
};

const LIBELLES_MODE: Record<ModePaiement, string> = { especes: "en espèces", cheque: "par chèque" };

/** « 30 € par chèque + 5 € en espèces » (ou l'ancienne forme : montant et mode) */
function texteRecu(etat: EtatLivraison): string {
  if (etat.cheque != null || etat.especes != null) {
    const parts = [
      (etat.cheque ?? 0) > 0 ? `${formaterPrix(etat.cheque!)} par chèque` : null,
      (etat.especes ?? 0) > 0 ? `${formaterPrix(etat.especes!)} en espèces` : null,
    ].filter(Boolean);
    return parts.length ? parts.join(" + ") : formaterPrix(0);
  }
  return `${formaterPrix(etat.montant ?? 0)}${etat.mode ? ` ${LIBELLES_MODE[etat.mode]}` : ""}`;
}

/** Champ vide = 0 € ; null si invalide */
const saisieOuZero = (texte: string) => (texte.trim() === "" ? 0 : saisieVersCentimes(texte));

/** Ce que le client doit régler à cette livraison (jamais négatif). */
const aEncaisser = (a: Pick<ArretTournee, "totalCentimes" | "duAvantCentimes">) =>
  Math.max(0, a.totalCentimes + a.duAvantCentimes);

const HEURE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });

/** Montant à encaisser : le panier, plus ce que le client devait déjà (ou moins son avoir). */
function AEncaisser({ total, duAvant }: { total: number; duAvant: number }) {
  if (duAvant === 0) return <p className="mt-1 text-sm text-stone-600">À encaisser : {formaterPrix(total)}</p>;
  const aPayer = Math.max(0, total + duAvant);
  if (duAvant > 0)
    return (
      <div className="mt-2 space-y-1">
        <BandeauDu libelle="Doit déjà (livraisons précédentes)" montant={duAvant} />
        <p className="text-sm">
          <span className="font-bold">À encaisser : {formaterPrix(aPayer)}</span>
          <span className="text-stone-600">
            {" "}
            ({formaterPrix(total)} + {formaterPrix(duAvant)} dus)
          </span>
        </p>
      </div>
    );
  return (
    <p className="mt-1 text-sm">
      <span className="font-semibold text-amber-900">À encaisser : {formaterPrix(aPayer)}</span>
      <span className="block text-stone-600">
        {formaterPrix(total)} {duAvant > 0 ? `+ ${formaterPrix(duAvant)} dus (livraisons précédentes)` : `− ${formaterPrix(-duAvant)} d'avoir`}
      </span>
    </p>
  );
}

/** Différence entre ce qui est dû et ce qui est reçu : reste dû, ou avoir pour le client. */
function EcartPaiement({ du, recu, apres = false }: { du: number; recu: number; apres?: boolean }) {
  if (recu === du) return apres ? null : <span className="text-stone-600">Montant exact.</span>;
  const ecart = Math.abs(recu - du);
  return (
    <span className={cx(recu < du ? "font-bold text-red-700" : "font-medium text-feuille-700", apres && "block")}>
      {recu < du
        ? `${formaterPrix(ecart)} ${apres ? "restent dus" : "resteront dus"} (ajoutés au compte du client).`
        : `${formaterPrix(ecart)} d'avoir pour le client (déduits de sa prochaine livraison).`}
    </span>
  );
}

type SaisieEncaissement = { cheque: string; especes: string; especesTouchees: boolean };

/**
 * Encaissement en deux lignes : reçu en chèque et reçu en espèces. Tant que la
 * ligne espèces n'est pas touchée, elle prend ce qui reste après le chèque.
 */
function SaisiePaiement({
  nom,
  idArret,
  du,
  saisie,
  onChange,
  onPaye,
  onLivre,
}: {
  nom: string;
  idArret: string;
  du: number;
  saisie: SaisieEncaissement;
  onChange: (saisie: SaisieEncaissement) => void;
  onPaye: (paiement: { chequeCentimes: number; especesCentimes: number }) => void;
  onLivre: () => void;
}) {
  const cheque = saisieOuZero(saisie.cheque);
  const especes = saisieOuZero(saisie.especes);
  const montant = cheque !== null && especes !== null ? cheque + especes : null;
  return (
    <div role="group" aria-label={`Paiement de ${nom}`} className="mt-2 space-y-2">
      <p className="text-sm font-medium text-stone-700">Encaissé :</p>
      <div className="grid grid-cols-2 gap-2">
        <Champ
          label="En chèque (€)"
          name={`cheque-${idArret}`}
          inputMode="decimal"
          placeholder="0"
          value={saisie.cheque}
          erreur={cheque === null ? "Montant invalide" : undefined}
          onChange={(e) => {
            const texte = e.target.value;
            const c = saisieOuZero(texte);
            onChange(
              !saisie.especesTouchees && c !== null
                ? { ...saisie, cheque: texte, especes: centimesVersSaisie(Math.max(0, du - c)) }
                : { ...saisie, cheque: texte },
            );
          }}
        />
        <Champ
          label="En espèces (€)"
          name={`especes-${idArret}`}
          inputMode="decimal"
          placeholder="0"
          value={saisie.especes}
          erreur={especes === null ? "Montant invalide" : undefined}
          onChange={(e) => onChange({ ...saisie, especes: e.target.value, especesTouchees: true })}
        />
      </div>
      {montant !== null && (
        <p className="text-sm">
          {(cheque ?? 0) > 0 && (especes ?? 0) > 0 && (
            <span className="block font-medium">Total reçu : {formaterPrix(montant)}</span>
          )}
          <EcartPaiement du={du} recu={montant} />
        </p>
      )}
      <div className="grid grid-cols-[2fr_1fr] gap-2">
        <Bouton
          taille="grand"
          className="w-full"
          disabled={montant === null}
          onClick={() =>
            cheque !== null && especes !== null && onPaye({ chequeCentimes: cheque, especesCentimes: especes })
          }
        >
          Livré et payé
        </Bouton>
        <Bouton taille="grand" variante="secondaire" className="w-full" onClick={onLivre}>
          Livré
        </Bouton>
      </div>
    </div>
  );
}

const route = (t: Troncon) => `${formaterDuree(t.dureeSecondes)} · ${formaterDistance(t.distanceMetres)}`;

export function Tournee({
  date,
  secteur,
  arrets,
  supplementsCatalogue = [],
  estAdmin,
  demarreeLe,
}: {
  date: string;
  secteur: { id: string; nom: string; couleur: string; depart: { lat: number; lng: number; adresse: string } };
  arrets: ArretTournee[];
  /** Suppléments du catalogue, proposés en compléments à la livraison */
  supplementsCatalogue?: SupplementCatalogue[];
  estAdmin: boolean;
  /** Heure de départ de la tournée (clients prévenus), ou null */
  demarreeLe: string | null;
}) {
  const [depart, setDepart] = useState<{ le: string; prevenus?: number; clients?: number } | null>(
    demarreeLe ? { le: demarreeLe } : null,
  );
  const parId = useMemo(() => new Map(arrets.map((a) => [a.id, a])), [arrets]);
  const [ordre, setOrdre] = useState(() => arrets.map((a) => a.id));
  const [etats, setEtats] = useState<Record<string, EtatLivraison>>(() =>
    Object.fromEntries(
      arrets.map((a) => [
        a.id,
        {
          livree: a.livree,
          heure: a.livreeLe,
          payee: a.payee,
          montant: a.montantRecuCentimes,
          mode: a.modePaiement,
          cheque: a.recuChequeCentimes ?? null,
          especes: a.recuEspecesCentimes ?? null,
        },
      ]),
    ),
  );
  // Reçu en chèque et en espèces, saisis par le livreur avant d'appuyer sur « Livré et payé ».
  // Par défaut tout en espèces ; tant que la ligne espèces n'est pas touchée, elle prend le reste après le chèque.
  const [saisies, setSaisies] = useState<Record<string, SaisieEncaissement>>({});
  const saisieDe = (a: ArretTournee) =>
    saisies[a.id] ?? { cheque: "", especes: centimesVersSaisie(aEncaisser(a)), especesTouchees: false };
  const [file, setFile] = useState<ActionLivraison[]>([]);
  const [reorganiser, setReorganiser] = useState(false);
  const [infos, setInfos] = useState<{ texte: string; avertissement?: string } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const envoiEnCours = useRef(false);
  const [itineraire, setItineraire] = useState<({ cle: string } & ResultatTrajet) | null>(null);
  // Arrêt qui vient d'être livré : on y propose de partir tout de suite vers le suivant
  const [justeLivre, setJusteLivre] = useState<string | null>(null);
  // Petit rappel affiché juste après « Démarrer la tournée »
  const [rappelComplements, setRappelComplements] = useState(false);

  // Envoie les appuis en attente ; s'arrête à la première coupure réseau
  const vider = useCallback(async (aEnvoyer: ActionLivraison[]) => {
    if (envoiEnCours.current || aEnvoyer.length === 0) return;
    envoiEnCours.current = true;
    try {
      const { restantes, refus } = await viderFile(aEnvoyer, (a) =>
        marquerLivraison(
          a.commandeId,
          a.livree,
          a.horodatage,
          a.payee ?? true,
          a.chequeCentimes !== undefined || a.especesCentimes !== undefined
            ? { chequeCentimes: a.chequeCentimes ?? 0, especesCentimes: a.especesCentimes ?? 0 }
            : a.montantCentimes !== undefined
              ? { montantCentimes: a.montantCentimes, mode: a.mode ?? null }
              : undefined,
        ),
      );
      // Des appuis ont pu arriver pendant l'envoi : on garde ceux qui ne sont pas partis
      setFile((actuelle) => {
        const envoyees = aEnvoyer.filter((a) => !restantes.includes(a));
        const suite = actuelle.filter((a) => !envoyees.includes(a));
        ecrireFile(window.localStorage, suite);
        return suite;
      });
      if (refus.length) setErreur(refus.map((r) => r.erreur).join(" "));
    } finally {
      envoiEnCours.current = false;
    }
  }, []);

  // Au chargement (après le premier affichage) : on reprend les appuis restés dans le téléphone
  useEffect(() => {
    const minuteur = window.setTimeout(() => {
      const enAttente = lireFile(window.localStorage).filter((a) => parId.has(a.commandeId));
      if (enAttente.length === 0) return;
      setFile(enAttente);
      setEtats((e) => {
        const copie = { ...e };
        for (const a of enAttente)
          copie[a.commandeId] = {
            livree: a.livree,
            heure: a.livree ? a.horodatage : null,
            payee: a.livree ? (a.payee ?? true) : null,
            montant: a.montantCentimes ?? null,
            mode: a.mode ?? null,
            cheque: a.chequeCentimes ?? null,
            especes: a.especesCentimes ?? null,
          };
        return copie;
      });
      void vider(enAttente);
    }, 0);
    return () => window.clearTimeout(minuteur);
  }, [parId, vider]);

  // Retour du réseau, et nouvel essai régulier tant qu'il reste des appuis
  useEffect(() => {
    if (file.length === 0) return;
    const essayer = () => void vider(file);
    window.addEventListener("online", essayer);
    const minuteur = window.setInterval(essayer, 30_000);
    return () => {
      window.removeEventListener("online", essayer);
      window.clearInterval(minuteur);
    };
  }, [file, vider]);

  /** Livré et payé, livré sans paiement, ou annulation de la livraison (payee null). */
  function basculer(id: string, payee: boolean | null, paiement?: { chequeCentimes: number; especesCentimes: number }) {
    const livree = payee !== null;
    const recu = livree && payee && paiement ? paiement : undefined;
    const action: ActionLivraison = {
      commandeId: id,
      livree,
      horodatage: new Date().toISOString(),
      ...(livree ? { payee } : {}),
      ...(recu ? { chequeCentimes: recu.chequeCentimes, especesCentimes: recu.especesCentimes } : {}),
    };
    setEtats((e) => ({
      ...e,
      [id]: {
        livree,
        heure: livree ? action.horodatage : null,
        payee,
        montant: recu ? recu.chequeCentimes + recu.especesCentimes : null,
        mode: null,
        cheque: recu?.chequeCentimes ?? null,
        especes: recu?.especesCentimes ?? null,
      },
    }));
    setJusteLivre(livree ? id : null);
    const suite = ajouterALaFile(file, action);
    setFile(suite);
    ecrireFile(window.localStorage, suite);
    void vider(suite);
  }

  function deplacer(index: number, sens: -1 | 1) {
    const cible = index + sens;
    if (cible < 0 || cible >= ordre.length) return;
    const copie = [...ordre];
    [copie[index], copie[cible]] = [copie[cible], copie[index]];
    setOrdre(copie);
  }

  const arretsOrdonnes = ordre.map((id) => parId.get(id)!).filter(Boolean);
  const restants = arretsOrdonnes.filter((a) => !etats[a.id]?.livree);
  const prochain = restants[0];
  const nbLivres = arretsOrdonnes.length - restants.length;
  const positions = arretsOrdonnes.flatMap((a) => (a.position ? [a.position] : []));
  const distanceEstimee = longueurTrajet([secteur.depart, ...positions, secteur.depart]);

  // Itinéraire par les routes : départ → arrêts dans l'ordre → retour
  const cleTrajet = positions.length ? cleDuTrajet([secteur.depart, ...positions, secteur.depart]) : null;
  const trajet = itineraire && itineraire.cle === cleTrajet ? itineraire.trajet : null;
  const temps = trajet ? tempsEntreArrets(trajet, positions.length) : null;
  const tempsParArret = new Map<string, Troncon>();
  if (temps) arretsOrdonnes.filter((a) => a.position).forEach((a, j) => tempsParArret.set(a.id, temps.arrivees[j]));
  const resteSecondes = temps
    ? restants.reduce((t, a) => t + (tempsParArret.get(a.id)?.dureeSecondes ?? 0), 0) + temps.retour.dureeSecondes
    : null;
  const departRestant =
    [...arretsOrdonnes].reverse().find((a) => etats[a.id]?.livree && a.position)?.position ?? secteur.depart;
  const lienComplet = lienTourneeGoogleMaps(
    departRestant,
    restants.flatMap((a) => (a.position ? [a.position] : [])),
  );

  // Calculé quand l'ordre change (pas pendant « Réorganiser ») ; le dernier tracé
  // reste dans le téléphone pour les zones sans réseau
  useEffect(() => {
    if (!cleTrajet || reorganiser) return;
    let annule = false;
    const minuteur = window.setTimeout(async () => {
      const memorise = lireTrajetMemorise(window.localStorage, cleTrajet);
      if (memorise) return setItineraire({ cle: cleTrajet, trajet: memorise });
      try {
        const res = await fetch("/api/trajet", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ points: pointsDeLaCle(cleTrajet) }),
        });
        if (!res.ok || annule) return;
        const r = (await res.json()) as ResultatTrajet;
        if (annule) return;
        setItineraire({ cle: cleTrajet, ...r });
        if (r.trajet) memoriserTrajet(window.localStorage, cleTrajet, r.trajet);
      } catch {
        // Hors connexion : lignes droites en attendant
      }
    }, 300);
    return () => {
      annule = true;
      window.clearTimeout(minuteur);
    };
  }, [cleTrajet, reorganiser]);

  function defilerVers(id: string) {
    document.getElementById(`arret-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="space-y-4">
      {file.length > 0 && (
        <MessageInfo>
          📶 Hors connexion ? {file.length} livraison{file.length > 1 ? "s" : ""} en attente d&apos;envoi : elles
          partiront dès que le réseau revient. Gardez cette page ouverte.
        </MessageInfo>
      )}
      {erreur && <MessageErreur>{erreur}</MessageErreur>}

      <Carte className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-lg font-bold">
            {nbLivres} / {arretsOrdonnes.length} livré{nbLivres > 1 ? "s" : ""}
          </p>
          {trajet ? (
            <p className="text-right text-sm text-stone-600">
              {formaterDistance(trajet.distanceMetres)} · {formaterDuree(trajet.dureeSecondes)} de route
            </p>
          ) : (
            positions.length > 0 && (
              <p className="text-sm text-stone-600">≈ {formaterDistance(distanceEstimee)} à vol d&apos;oiseau</p>
            )
          )}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-stone-200">
          <div
            className="h-full bg-feuille-600 transition-all"
            style={{ width: `${arretsOrdonnes.length ? (100 * nbLivres) / arretsOrdonnes.length : 0}%` }}
          />
        </div>
        {nbLivres > 0 && restants.length > 0 && resteSecondes !== null && (
          <p className="text-sm text-stone-600">Reste ≈ {formaterDuree(resteSecondes)} de route, retour compris.</p>
        )}
        {itineraire?.cle === cleTrajet && !itineraire?.trajet && itineraire?.raison && (
          <p className="text-sm text-amber-800">Itinéraire par les routes indisponible : {itineraire.raison}</p>
        )}

        {rappelComplements && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl bg-marque-50 px-4 py-3 ring-2 ring-marque-600"
          >
            <p className="text-lg font-bold text-marque-900">👋 Coucou, as-tu pensé à tes compléments ?</p>
            <Bouton taille="petit" className="shrink-0 whitespace-nowrap" onClick={() => setRappelComplements(false)}>
              OK 👍
            </Bouton>
          </div>
        )}
        {depart ? (
          <p role="status" className="text-sm font-medium text-feuille-800">
            🚚 Tournée démarrée à {HEURE.format(new Date(depart.le))}
            {depart.clients !== undefined &&
              ` · ${depart.prevenus} client${depart.prevenus === 1 ? "" : "s"} sur ${depart.clients} prévenu${depart.prevenus === 1 ? "" : "s"} par notification`}
            . Le client suivant est prévenu à chaque « Livré ».
          </p>
        ) : (
          restants.length > 0 && (
            <div className="space-y-1">
              <Bouton
                taille="grand"
                className="w-full"
                disabled={enCours}
                onClick={() =>
                  demarrer(async () => {
                    setErreur(null);
                    const r = await demarrerTournee(date, secteur.id);
                    if (!r.ok) return setErreur(r.erreur);
                    setDepart({ le: r.demarreeLe, prevenus: r.prevenus, clients: r.clients });
                    setRappelComplements(true);
                  })
                }
              >
                {enCours ? "…" : "🚚 Démarrer la tournée"}
              </Bouton>
              <p className="text-center text-sm text-stone-600">
                Les clients qui ont activé les notifications reçoivent leur heure d&apos;arrivée estimée.
              </p>
            </div>
          )
        )}

        {prochain ? (
          <div className="rounded-2xl bg-marque-50 p-3 ring-1 ring-marque-100">
            <p className="text-sm text-stone-600">
              Prochain arrêt
              {tempsParArret.has(prochain.id) && ` · 🚗 ${route(tempsParArret.get(prochain.id)!)}`}
            </p>
            <button type="button" className="text-left" onClick={() => defilerVers(prochain.id)}>
              <span className="block text-lg font-bold">
                {ordre.indexOf(prochain.id) + 1}. {prochain.nom}
              </span>
              <span className="block text-stone-700">
                {prochain.adresse}, {prochain.commune}
              </span>
            </button>
            {prochain.position && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <LienExterneBouton href={lienWaze(prochain.position)} target="_blank" rel="noopener noreferrer" variante="principal">
                  Waze
                </LienExterneBouton>
                <LienExterneBouton href={lienGoogleMaps(prochain.position)} target="_blank" rel="noopener noreferrer" variante="principal">
                  Google Maps
                </LienExterneBouton>
              </div>
            )}
          </div>
        ) : (
          arretsOrdonnes.length > 0 && <p className="font-semibold text-feuille-700">🎉 Tournée terminée !</p>
        )}

        <div className="flex flex-wrap gap-2">
          <Bouton
            variante="secondaire"
            taille="petit"
            disabled={enCours || reorganiser}
            onClick={() =>
              demarrer(async () => {
                setErreur(null);
                const r = await optimiserTournee(date, secteur.id);
                if (!r.ok) return setErreur(r.erreur);
                setOrdre(r.ordre.filter((id) => parId.has(id)));
                setInfos({
                  texte:
                    r.methode === "openrouteservice"
                      ? `${r.optimal ? "Meilleur ordre possible" : "Ordre optimisé"} par les routes${r.distanceMetres ? ` : ${formaterDistance(r.distanceMetres)}` : ""}${r.dureeSecondes ? `, ${formaterDuree(r.dureeSecondes)} de route` : ""}.`
                      : "Ordre optimisé à vol d'oiseau (sans tenir compte des routes).",
                  avertissement: r.avertissement,
                });
              })
            }
          >
            {enCours && !reorganiser ? "Calcul…" : "Optimiser l'ordre"}
          </Bouton>
          {reorganiser ? (
            <Bouton
              taille="petit"
              disabled={enCours}
              onClick={() =>
                demarrer(async () => {
                  const r = await enregistrerOrdre(ordre);
                  if (!r.ok) return setErreur(r.erreur);
                  setReorganiser(false);
                  setInfos({ texte: "Ordre enregistré." });
                })
              }
            >
              Enregistrer l&apos;ordre
            </Bouton>
          ) : (
            <Bouton variante="secondaire" taille="petit" onClick={() => setReorganiser(true)}>
              Réorganiser
            </Bouton>
          )}
          {lienComplet && (
            <LienExterneBouton href={lienComplet.url} target="_blank" rel="noopener noreferrer" taille="petit">
              {lienComplet.arrets < restants.length ? `Google Maps (${lienComplet.arrets} prochains)` : "Tout dans Google Maps"}
            </LienExterneBouton>
          )}
        </div>
        {infos && (
          <p className="text-sm text-stone-700">
            {infos.texte} {infos.avertissement && <span className="text-amber-800">{infos.avertissement}</span>}
          </p>
        )}
      </Carte>

      {positions.length > 0 && (
        <CarteTournee
          depart={secteur.depart}
          couleur={secteur.couleur}
          onChoisir={defilerVers}
          trace={reorganiser ? null : trajet?.geometrie}
          points={arretsOrdonnes.flatMap((a, i) =>
            a.position ? [{ id: a.id, ...a.position, numero: i + 1, livre: Boolean(etats[a.id]?.livree) }] : [],
          )}
        />
      )}
      <p className="text-sm text-stone-600">Départ : {secteur.depart.adresse}</p>

      <ol className="space-y-3">
        {arretsOrdonnes.map((a, i) => {
          const etat = etats[a.id];
          return (
            <li key={a.id} id={`arret-${a.id}`}>
              <section
                aria-label={`Arrêt ${i + 1} : ${a.nom}`}
                className={cx(
                  "rounded-3xl bg-white p-4 shadow-[0_2px_8px_rgb(53_3_122/0.06)] ring-1",
                  etat?.livree ? "ring-feuille-600/40" : "ring-marque-100",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-full font-bold text-white"
                    style={{ backgroundColor: etat?.livree ? "#15803d" : secteur.couleur }}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-bold">{a.nom}</p>
                    <p className="text-stone-700">
                      {a.adresse}
                      {a.complement && `, ${a.complement}`}, {a.commune}
                    </p>
                  </div>
                  {reorganiser && (
                    <div className="flex flex-col gap-1">
                      <Bouton variante="secondaire" taille="petit" aria-label={`Monter ${a.nom}`} disabled={i === 0} onClick={() => deplacer(i, -1)}>
                        ↑
                      </Bouton>
                      <Bouton
                        variante="secondaire"
                        taille="petit"
                        aria-label={`Descendre ${a.nom}`}
                        disabled={i === arretsOrdonnes.length - 1}
                        onClick={() => deplacer(i, 1)}
                      >
                        ↓
                      </Bouton>
                    </div>
                  )}
                </div>

                {!reorganiser && tempsParArret.has(a.id) && (
                  <p className="mt-1 text-sm text-stone-600">
                    🚗 {route(tempsParArret.get(a.id)!)} depuis {a.id === arretsOrdonnes.find((x) => x.position)?.id ? "le départ" : "l'arrêt précédent"}
                  </p>
                )}
                {a.notesLivraison && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 font-medium text-amber-900 ring-1 ring-amber-200">
                    {a.notesLivraison}
                  </p>
                )}
                <PastilleNonAimes liste={a.nonAimes} className="mt-2" />
                <p className="mt-2">{a.contenu}</p>
                {a.offert && <p className="font-medium text-peche-700">🎁 À remettre : {a.offert}</p>}
                {a.notesCommande && <p className="text-sm text-amber-800">« {a.notesCommande} »</p>}
                <AEncaisser total={a.totalCentimes} duAvant={a.duAvantCentimes} />

                {!reorganiser && (
                  <>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {a.telephone ? (
                        <LienExterneBouton href={`tel:${a.telephone}`} taille="petit" aria-label={`Appeler ${a.nom} au ${formaterTelephone(a.telephone)}`}>
                          Appeler
                        </LienExterneBouton>
                      ) : (
                        <span />
                      )}
                      {a.position ? (
                        <>
                          <LienExterneBouton href={lienGoogleMaps(a.position)} target="_blank" rel="noopener noreferrer" taille="petit">
                            Maps
                          </LienExterneBouton>
                          <LienExterneBouton href={lienWaze(a.position)} target="_blank" rel="noopener noreferrer" taille="petit">
                            Waze
                          </LienExterneBouton>
                        </>
                      ) : (
                        <span className="col-span-2 self-center text-sm text-stone-500">Position inconnue</span>
                      )}
                    </div>
                    {!etat?.livree && <Complements arret={a} catalogue={supplementsCatalogue} />}
                    {etat?.livree ? (
                      <>
                        <Bouton taille="grand" variante="secondaire" className="mt-2 w-full" onClick={() => basculer(a.id, null)}>
                          {`✓ ${etat.payee === false ? "Livré · non payé" : "Livré et payé"}${etat.heure ? ` à ${HEURE.format(new Date(etat.heure))}` : ""} · annuler`}
                        </Bouton>
                        {etat.payee !== false && etat.montant != null && (
                          <p className="mt-1 text-sm text-stone-700">
                            Reçu : {texteRecu(etat)}
                            <EcartPaiement du={aEncaisser(a)} recu={etat.montant} apres />
                          </p>
                        )}
                      </>
                    ) : (
                      <SaisiePaiement
                        nom={a.nom}
                        idArret={a.id}
                        du={aEncaisser(a)}
                        saisie={saisieDe(a)}
                        onChange={(saisie) => setSaisies((ss) => ({ ...ss, [a.id]: saisie }))}
                        onPaye={(paiement) => basculer(a.id, true, paiement)}
                        onLivre={() => basculer(a.id, false)}
                      />
                    )}
                    {etat?.livree && etat.payee === false && <PhotoDepot commandeId={a.id} nom={a.nom} />}
                    {etat?.livree && etat.payee === false && (
                      <BandeauDu
                        className="mt-2"
                        libelle="Reste dû"
                        montant={a.duAvantCentimes + a.totalCentimes}
                        detail="Pas payé : à encaisser à la prochaine livraison."
                      />
                    )}
                    {etat?.livree && a.id === justeLivre && prochain && (
                      <div role="group" aria-label="Arrêt suivant" className="mt-2 rounded-xl bg-marque-50 p-3 ring-1 ring-marque-600/30">
                        <p className="text-sm text-stone-600">
                          Ensuite
                          {tempsParArret.has(prochain.id) && ` · 🚗 ${route(tempsParArret.get(prochain.id)!)}`}
                        </p>
                        <p className="font-bold">
                          {ordre.indexOf(prochain.id) + 1}. {prochain.nom}
                        </p>
                        {prochain.position ? (
                          <div className="mt-2 space-y-2">
                            <LienExterneBouton
                              href={lienWaze(prochain.position)}
                              target="_blank"
                              rel="noopener noreferrer"
                              variante="principal"
                              className="w-full"
                            >
                              Y aller avec Waze
                            </LienExterneBouton>
                            <a
                              href={lienGoogleMaps(prochain.position)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block text-center text-sm font-semibold text-marque-800 underline"
                            >
                              ou avec Google Maps
                            </a>
                          </div>
                        ) : (
                          <p className="text-sm text-stone-500">Position inconnue</p>
                        )}
                      </div>
                    )}
                    {estAdmin && (
                      <Link href={`/commandes/${a.id}`} className="mt-2 block text-center text-sm font-semibold text-marque-800 underline">
                        Voir la commande
                      </Link>
                    )}
                  </>
                )}
              </section>
            </li>
          );
        })}
      </ol>
      {temps && !reorganiser && (
        <p className="text-sm text-stone-600">🏠 Retour au départ : {route(temps.retour)}</p>
      )}
    </div>
  );
}
