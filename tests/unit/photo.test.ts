import { describe, expect, it } from "vitest";
import { cheminPhoto, dimensionsReduites } from "@/lib/domaine/photo";

describe("photo du panier déposé", () => {
  it("réduit le plus grand côté à 1280 px, proportions gardées", () => {
    expect(dimensionsReduites(4032, 3024)).toEqual({ largeur: 1280, hauteur: 960 });
    expect(dimensionsReduites(3024, 4032)).toEqual({ largeur: 960, hauteur: 1280 });
    expect(dimensionsReduites(800, 600)).toEqual({ largeur: 800, hauteur: 600 });
  });
  it("lien secret de la photo", () => {
    expect(cheminPhoto("abc", "0f")).toBe("/api/photos/abc?cle=0f");
  });
});
