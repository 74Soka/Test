import type { ClientBase } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeErreur, creerBaseDeTest, creerCompte, creerCompteEnLigne, en, type BaseDeTest } from "./outils";
import { creerClient, creerSecteur } from "./fabrique";

/** « Ce que je n'aime pas » : liste rangée sur la fiche, par le client ou par l'équipe. */

let base: BaseDeTest;
let admin: string;
let secteur: string;

const comme = <T>(userId: string, fn: (c: ClientBase) => Promise<T>) =>
  en(base.client, { role: "authenticated", userId }, fn);
/** Code d'erreur de la requête (undefined si elle passe). */
async function refus(requete: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await requete();
    return undefined;
  } catch (e) {
    return codeErreur(e);
  }
}

const anonyme = <T>(fn: (c: ClientBase) => Promise<T>) => en(base.client, { role: "anon" }, fn);

async function liste(client: string): Promise<string[]> {
  const { rows } = await base.client.query<{ non_aimes: string[] }>(
    "select non_aimes from public.clients where id = $1",
    [client],
  );
  return rows[0].non_aimes;
}

beforeAll(async () => {
  base = await creerBaseDeTest();
  admin = await creerCompte(base.client, "admin");
  secteur = await creerSecteur(base.client);
});

afterAll(async () => {
  await base?.detruire();
});

describe("ce que je n'aime pas", () => {
  it("vide par défaut ; l'équipe la remplit, nettoyée (espaces, vides, doublons)", async () => {
    const client = await creerClient(base.client, secteur);
    expect(await liste(client)).toEqual([]);
    await comme(admin, (c) =>
      c.query("update public.clients set non_aimes = $2 where id = $1", [
        client,
        ["  Céleri ", "", "céleri", "Betterave   rouge"],
      ]),
    );
    expect(await liste(client)).toEqual(["Céleri", "Betterave rouge"]);
  });

  it("le client change sa propre liste ; pas celle d'un autre", async () => {
    const client = await creerClient(base.client, secteur);
    const autre = await creerClient(base.client, secteur);
    const compte = await creerCompteEnLigne(base.client, "non-aimes@exemple.fr");
    await base.client.query("insert into public.comptes_clients (user_id, client_id) values ($1, $2)", [compte, client]);
    const { rows } = await comme(compte, (c) =>
      c.query<{ liste: string[] }>("select public.changer_mes_non_aimes($1) as liste", [["Fenouil", "Radis"]]),
    );
    expect(rows[0].liste).toEqual(["Fenouil", "Radis"]);
    expect(await liste(client)).toEqual(["Fenouil", "Radis"]);
    expect(await liste(autre)).toEqual([]);
    // Il ne peut pas modifier directement la fiche
    await comme(compte, (c) => c.query("update public.clients set non_aimes = '{Ail}' where id = $1", [autre]));
    expect(await liste(autre)).toEqual([]);
  });

  it("compte pas encore relié, anonyme, liste trop longue : refusé", async () => {
    const compte = await creerCompteEnLigne(base.client, "non-aimes-seul@exemple.fr");
    expect(await refus(() => comme(compte, (c) => c.query("select public.changer_mes_non_aimes('{Ail}')")))).toBe(
      "PN059",
    );
    expect(await refus(() => anonyme((c) => c.query("select public.changer_mes_non_aimes('{Ail}')")))).toBe(
      "42501",
    );
    const client = await creerClient(base.client, secteur);
    const trop = Array.from({ length: 31 }, (_, i) => `Produit ${i}`);
    expect(
      await refus(() =>
        comme(admin, (c) => c.query("update public.clients set non_aimes = $2 where id = $1", [client, trop])),
      ),
    ).toBe("PN058");
    expect(
      await refus(() =>
        comme(admin, (c) => c.query("update public.clients set non_aimes = $2 where id = $1", [client, ["x".repeat(41)]])),
      ),
    ).toBe("PN058");
  });
});
