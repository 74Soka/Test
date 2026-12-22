/** Photo du panier déposé, en grand, avec un lien pour l'ouvrir. */
export function PhotoLivraison({ lien, legende = "📸 Votre panier déposé devant chez vous" }: { lien: string; legende?: string }) {
  return (
    <figure className="space-y-1">
      <a href={lien} target="_blank" rel="noopener noreferrer" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lien} alt="Photo du panier déposé" loading="lazy" className="max-h-72 w-full rounded-2xl object-cover" />
      </a>
      <figcaption className="text-sm text-stone-600">{legende}</figcaption>
    </figure>
  );
}
