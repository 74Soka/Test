import { TEXTE_SANS_ENGAGEMENT } from "@/lib/domaine/habituelle";

/** « Vous n'avez plus rien à faire ! … Cela ne vous engage en rien… » */
export function MessageSansEngagement() {
  return (
    <div className="rounded-2xl bg-feuille-50 px-4 py-3 ring-1 ring-feuille-600/30">
      <p className="font-titre text-lg text-feuille-800">{TEXTE_SANS_ENGAGEMENT.titre}</p>
      <p className="mt-1 text-feuille-900">{TEXTE_SANS_ENGAGEMENT.corps}</p>
    </div>
  );
}
