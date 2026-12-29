import type { Metadata } from "next";
import Link from "next/link";
import { INSTAGRAM, TELEPHONE_COMMANDES } from "@/lib/paniers-publics";

/**
 * Politique de confidentialité, publique (exigée par Google Play et l'App Store).
 * Mise à jour : à chaque nouveau service qui reçoit des données des clients.
 */

export const metadata: Metadata = {
  title: { absolute: "Politique de confidentialité · Frais et Français" },
  description: "Quelles données Frais et Français garde, pourquoi, avec qui, et comment les modifier ou les supprimer.",
  robots: { index: true, follow: true },
};

const MISE_A_JOUR = "9 décembre 2026";

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2 rounded-3xl bg-white p-5 ring-1 ring-marque-100">
      <h2 className="text-lg font-extrabold text-marque-800">{titre}</h2>
      <div className="space-y-2 text-stone-800">{children}</div>
    </section>
  );
}

export default function PageConfidentialite() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-6 pb-[max(3rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Logo Frais et Français" width={72} height={72} className="size-18 shrink-0" />
        <div>
          <h1 className="font-titre text-2xl leading-tight text-marque-800">Politique de confidentialité</h1>
          <p className="text-sm text-stone-600">Mise à jour le {MISE_A_JOUR}</p>
        </div>
      </header>

      <Bloc titre="Qui sommes-nous ?">
        <p>
          Frais et Français livre des paniers de fruits et légumes dans le Var. C&apos;est nous qui décidons de
          l&apos;usage de vos données (responsable du traitement).
        </p>
        <p>
          Contact : <a href={`tel:${TELEPHONE_COMMANDES.international}`} className="font-semibold underline">{TELEPHONE_COMMANDES.affiche}</a>
          {" · "}
          <a href={INSTAGRAM.url} className="font-semibold underline">Instagram {INSTAGRAM.compte}</a>
        </p>
      </Bloc>

      <Bloc titre="Les données que nous gardons">
        <ul className="list-inside list-disc space-y-1">
          <li>Nom, prénom, e-mail, téléphone et mot de passe (chiffré) de votre compte.</li>
          <li>Adresse de livraison, sa position sur la carte et vos consignes (code du portail…).</li>
          <li>Vos commandes, ce que vous avez payé ou qu&apos;il reste à régler, et le mode de paiement.</li>
          <li>Votre carte de fidélité : graines, récompenses, parrain et filleuls, code de parrainage.</li>
          <li>Vos avis après une livraison, et votre accord (ou non) pour recevoir des SMS.</li>
          <li>Si vous les activez, l&apos;adresse technique de votre téléphone pour les notifications.</li>
        </ul>
        <p>Pas de publicité, pas de revente, pas de suivi de navigation : le site n&apos;utilise que le cookie de connexion.</p>
      </Bloc>

      <Bloc titre="Pourquoi">
        <ul className="list-inside list-disc space-y-1">
          <li>Préparer et livrer vos commandes, encaisser à la livraison (exécution de la commande).</li>
          <li>Tenir votre carte de fidélité et le parrainage (notre intérêt à fidéliser nos clients).</li>
          <li>
            Vous prévenir : livraison en route, rappels de commande, paniers de la semaine (notifications et SMS
            seulement si vous l&apos;avez accepté, et vous pouvez retirer cet accord à tout moment).
          </li>
        </ul>
      </Bloc>

      <Bloc titre="Avec qui">
        <p>Seuls Frais et Français et ses livreurs voient vos données. Nos prestataires techniques les traitent pour nous :</p>
        <ul className="list-inside list-disc space-y-1">
          <li>Supabase : base de données et comptes, hébergés dans l&apos;Union européenne.</li>
          <li>Netlify : hébergement du site (serveur à Francfort, en Allemagne ; société américaine, encadrée par les clauses
            types de la Commission européenne).</li>
          <li>Brevo (France) : e-mails et SMS.</li>
          <li>IGN Géoplateforme (France) et OpenRouteService (Allemagne) : trouver les adresses et calculer les tournées.</li>
          <li>Google, Apple ou Mozilla : acheminer les notifications vers votre téléphone.</li>
        </ul>
      </Bloc>

      <Bloc titre="Combien de temps">
        <p>
          Tant que vous êtes client. Si vous arrêtez, nous les supprimons à votre demande, et au plus tard 3 ans après
          votre dernière commande, sauf ce que la loi nous oblige à garder (pièces comptables).
        </p>
      </Bloc>

      <Bloc titre="Vos droits, et supprimer votre compte">
        <p>
          Vous pouvez consulter et corriger vos informations dans votre espace (Mon compte), et{" "}
          <strong>supprimer votre compte et toutes vos données</strong> vous-même : Mon compte → « Supprimer mon compte et
          mes données ». Vous pouvez aussi nous le demander par téléphone ou sur Instagram.
        </p>
        <p>
          Vous avez aussi le droit de vous opposer à un usage, de demander une copie de vos données et de saisir la CNIL
          (cnil.fr) si vous estimez que vos droits ne sont pas respectés.
        </p>
      </Bloc>

      <footer className="flex flex-col items-center gap-3 text-center text-stone-600">
        <Link href="/paniers" className="font-semibold text-marque-800 underline">
          Les paniers de la semaine
        </Link>
        <Link href="/connexion" className="font-semibold text-marque-800 underline">
          Mon espace client
        </Link>
      </footer>
    </main>
  );
}
