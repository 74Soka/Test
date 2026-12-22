import { describe, expect, it } from "vitest";
import {
  ajouterNonAime,
  produitDepuisLigne,
  produitsDesCompositions,
  resumeNonAimes,
  suggestionsNonAimes,
} from "@/lib/domaine/non-aimes";

describe("produits tirés des compositions", () => {
  it("retire quantité, contenant et « BIO »", () => {
    expect(produitDepuisLigne("500 g clémentines BIO")).toBe("Clémentines");
    expect(produitDepuisLigne("1 kg pommes de terre BIO")).toBe("Pommes de terre");
    expect(produitDepuisLigne("1 botte de cébettes BIO")).toBe("Cébettes");
    expect(produitDepuisLigne("1 barquette de tomates cerises BIO")).toBe("Tomates cerises");
    expect(produitDepuisLigne("1 grappe de tomates")).toBe("Tomates");
    expect(produitDepuisLigne("4 artichauts violets BIO")).toBe("Artichauts violets");
    expect(produitDepuisLigne("1 chou-fleur BIO")).toBe("Chou-fleur");
    expect(produitDepuisLigne("1 kg de carottes (de Cuers)")).toBe("Carottes");
    expect(produitDepuisLigne("  ")).toBeNull();
    expect(produitDepuisLigne("500 g")).toBeNull();
  });

  it("un seul produit par nom (singulier, pluriel, accents), trié", () => {
    expect(
      produitsDesCompositions(["2 courgettes\n1 oignon BIO\n1 salade", "1 courgette\n2 oignons\n1 échalote BIO"]),
    ).toEqual(["Courgettes", "Échalote", "Oignon", "Salade"]);
  });
});

describe("suggestions pendant la saisie", () => {
  const produits = ["Carottes", "Céleri", "Céleri-rave", "Chou-fleur", "Tomates cerises", "Poireaux"];

  it("« cel » propose céleri, sans accent ni majuscule", () => {
    expect(suggestionsNonAimes("cel", produits, [])).toEqual(["Céleri", "Céleri-rave"]);
    expect(suggestionsNonAimes("CÉL", produits, [])).toEqual(["Céleri", "Céleri-rave"]);
  });

  it("trouve aussi un mot au milieu, et ignore ce qui est déjà dans la liste", () => {
    expect(suggestionsNonAimes("cer", produits, [])).toEqual(["Tomates cerises"]);
    expect(suggestionsNonAimes("cel", produits, ["céleri"])).toEqual(["Céleri-rave"]);
    expect(suggestionsNonAimes("", produits, [])).toEqual([]);
  });
});

describe("liste", () => {
  it("ajout sans doublon, résumé pour l'équipe", () => {
    expect(ajouterNonAime(["Céleri"], "  céleri ")).toEqual(["Céleri"]);
    expect(ajouterNonAime(["Céleri"], "Fenouil")).toEqual(["Céleri", "Fenouil"]);
    expect(resumeNonAimes(["Céleri", "Fenouil"])).toBe("céleri, fenouil");
  });
});
