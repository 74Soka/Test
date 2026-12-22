import type { ClientBase } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeErreur, creerBaseDeTest, creerCompte, creerCompteEnLigne, en, type BaseDeTest } from "./outils";
import { creerArticle, creerClient, creerSecteur, enregistrerCommande } from "./fabrique";

/** Photo du panier déposé : après « Livré » seulement, lue par lien secret, effacée après 30 jours. */

let base: BaseDeTest;
let livreur: string;
let secteur: string;
let panier: string;
const PHOTO = Buffer.from("photo-jpeg-de-test").toString("base64");

const comme = <T>(userId: string, fn: (c: ClientBase) => Promise<T>) =>
  en(base.client, { role: "authenticated", userId }, fn);

async function refus(requete: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await requete();
    return undefined;
  } catch (e) {
    return codeErreur(e);
  }
}

/** Commande livrée : « Livré » (non payée) ou « Livré et payé ». */
async function commandeLivree(payee: boolean, date: string) {
  const client = await creerClient(base.client, secteur);
  const id = await enregistrerCommande(base.client, { clientId: client, date, lignes: [{ article_id: panier, quantite: 1 }] });
  await comme(livreur, (c) =>
    c.query("select public.marquer_livraison_paiements($1, true, now(), $2)", [id, payee]),
  );
  return { client, id };
}

const envoyer = (userId: string, id: string, image = PHOTO) =>
  comme(userId, (c) =>
    c.query<{ cle: string }>("select public.enregistrer_photo_livraison($1, $2, 'image/jpeg') as cle", [id, image]),
  );

beforeAll(async () => {
  base = await creerBaseDeTest();
  livreur = await creerCompte(base.client, "livreur");
  secteur = await creerSecteur(base.client, { jour: 6 });
  panier = await creerArticle(base.client, { categorie: "panier", prix: 3000 });
});

afterAll(async () => {
  await base?.detruire();
});

describe("photo du panier déposé", () => {
  it("après « Livré », le livreur l'envoie ; elle se lit avec la clé, sans connexion", async () => {
    const { id } = await commandeLivree(false, "2027-03-06");
    const { rows } = await envoyer(livreur, id);
    const cle = rows[0].cle;
    expect(cle).toMatch(/^[0-9a-f]{64}$/);
    const lire = (k: string) =>
      en(base.client, { role: "anon" }, (c) =>
        c.query<{ image_base64: string; type_mime: string }>("select * from public.lire_photo_livraison($1, $2)", [id, k]),
      );
    const lu = (await lire(cle)).rows;
    expect(lu).toHaveLength(1);
    expect(Buffer.from(lu[0].image_base64, "base64").toString()).toBe("photo-jpeg-de-test");
    expect((await lire("mauvaise-cle")).rows).toHaveLength(0);
  });

  it("refusée après « Livré et payé », ou par un client", async () => {
    const { id } = await commandeLivree(true, "2027-03-13");
    expect(await refus(() => envoyer(livreur, id))).toBe("PN063");
    const { id: autre, client } = await commandeLivree(false, "2027-03-20");
    const compte = await creerCompteEnLigne(base.client, "photo-client@exemple.fr");
    await base.client.query("insert into public.comptes_clients (user_id, client_id) values ($1, $2)", [compte, client]);
    expect(await refus(() => envoyer(compte, autre))).toBe("42501");
    expect(await refus(() => envoyer(livreur, autre, "pas du base64 !!"))).toBe("PN064");
  });

  it("le client voit la clé de sa photo, pas l'image ni celles des autres ; effacée après 30 jours", async () => {
    const { id, client } = await commandeLivree(false, "2027-03-27");
    const { id: autre } = await commandeLivree(false, "2027-03-27");
    await envoyer(livreur, id);
    await envoyer(livreur, autre);
    const compte = await creerCompteEnLigne(base.client, "photo-client2@exemple.fr");
    await base.client.query("insert into public.comptes_clients (user_id, client_id) values ($1, $2)", [compte, client]);
    const { rows } = await comme(compte, (c) => c.query("select commande_id, cle from public.photos_livraison"));
    expect(rows.map((r) => r.commande_id)).toEqual([id]);
    expect(await refus(() => comme(compte, (c) => c.query("select image from public.photos_livraison")))).toBe("42501");

    await base.client.query("update public.photos_livraison set created_at = now() - interval '31 days' where commande_id = $1", [id]);
    const { rows: n } = await base.client.query<{ n: number }>("select prive.effacer_vieilles_photos() as n");
    expect(n[0].n).toBe(1);
    const { rows: reste } = await base.client.query("select commande_id from public.photos_livraison where commande_id = $1", [id]);
    expect(reste).toHaveLength(0);
  });
});
