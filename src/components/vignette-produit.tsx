import { cx } from "./ui";

/** Petite photo d'un produit ; un appui l'ouvre en grand. */
export function VignetteProduit({ image, nom, className }: { image?: string | null; nom: string; className?: string }) {
  if (!image) return null;
  return (
    <a href={image} target="_blank" rel="noopener" className={cx("shrink-0", className)} aria-label={`Photo : ${nom}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image}
        alt=""
        width={56}
        height={56}
        loading="lazy"
        className="size-14 rounded-xl bg-white object-cover ring-1 ring-stone-200"
      />
    </a>
  );
}
