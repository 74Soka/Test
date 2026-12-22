import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { clientSupabase } from "@/lib/supabase/serveur";

/**
 * Photo du panier déposé, par son lien secret : /api/photos/<commande>?cle=<clé>.
 * Sans connexion, pour que la notification du client puisse l'afficher.
 */
export async function GET(requete: NextRequest, ctx: RouteContext<"/api/photos/[id]">) {
  const { id } = await ctx.params;
  const cle = requete.nextUrl.searchParams.get("cle") ?? "";
  if (!z.uuid().safeParse(id).success || !/^[0-9a-f]{64}$/.test(cle)) {
    return NextResponse.json({ erreur: "Photo introuvable" }, { status: 404 });
  }
  const supabase = await clientSupabase();
  const { data, error } = await supabase.rpc("lire_photo_livraison", { p_commande_id: id, p_cle: cle });
  if (error) return NextResponse.json({ erreur: "Photo indisponible" }, { status: 500 });
  const photo = data?.[0];
  if (!photo) return NextResponse.json({ erreur: "Photo introuvable ou effacée" }, { status: 404 });
  return new NextResponse(Buffer.from(photo.image_base64, "base64"), {
    headers: {
      "Content-Type": photo.type_mime,
      "Cache-Control": "private, max-age=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
