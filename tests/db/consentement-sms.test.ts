import type { ClientBase } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeErreur, creerBaseDeTest, creerCompte, creerCompteEnLigne, en, type BaseDeTest } from "./outils";
import { creerClient, creerSecteur } from "./fabrique";

/** Accord pour recevoir les SMS : case non cochée par défaut, date et origine gardées. */

let base: BaseDeTest;
let admin: string;
let secteur: string;

const comme = <T>(userId: string, fn: (c: ClientBase) => Promise<T>) =>
  en(base.client, { role: "authenticated", userId }, fn);
const anonyme = <T>(fn: (c: ClientBase) => Promise<T>) => en(base.client, { role: "anon" }, fn);

async function accord(client: string) {
  const { rows } = await base.client.query<{ consentement_sms: boolean; date: boolean; source: string | null }>(
    "select consentement_sms, consentement_sms_le is not null as date, consentement_sms_source as source from public.clients where id = $1",
    [client],
  );
  return rows[0];
}

beforeAll(async () => {
  base = await creerBaseDeTest();
  admin = await creerCompte(base.client, "admin");
  secteur = await creerSecteur(base.client);
});

afterAll(async () => {
  await base?.detruire();
});

describe("accord pour les SMS", () => {
  it("pas d'accord par défaut ; l'équipe le note (date, origine « équipe ») et peut le retirer", async () => {
    const client = await creerClient(base.client, secteur);
    expect(await accord(client)).toEqual({ consentement_sms: false, date: false, source: null });
    await comme(admin, (c) => c.query("update public.clients set consentement_sms = true where id = $1", [client]));
    expect(await accord(client)).toEqual({ consentement_sms: true, date: true, source: "equipe" });
    // Un autre changement de la fiche garde l'accord tel quel
    await comme(admin, (c) => c.query("update public.clients set consentement_sms = true, notes_livraison = 'x' where id = $1", [client]));
    expect(await accord(client)).toEqual({ consentement_sms: true, date: true, source: "equipe" });
    await comme(admin, (c) => c.query("update public.clients set consentement_sms = false where id = $1", [client]));
    expect(await accord(client)).toEqual({ consentement_sms: false, date: false, source: null });
  });

  it("coché à l'inscription : l'accord passe sur la fiche quand le compte y est relié", async () => {
    const client = await creerClient(base.client, secteur);
    const compte = await creerCompteEnLigne(base.client, "accord-inscription@exemple.fr");
    await comme(compte, (c) => c.query("select public.noter_consentement_sms(true, 'inscription')"));
    await base.client.query("insert into public.comptes_clients (user_id, client_id) values ($1, $2)", [compte, client]);
    expect(await accord(client)).toEqual({ consentement_sms: true, date: true, source: "inscription" });
  });

  it("non coché à l'inscription : rien sur la fiche ; le client le donne puis le retire dans Mon compte", async () => {
    const client = await creerClient(base.client, secteur);
    const compte = await creerCompteEnLigne(base.client, "accord-espace@exemple.fr");
    await base.client.query("insert into public.comptes_clients (user_id, client_id) values ($1, $2)", [compte, client]);
    expect((await accord(client)).consentement_sms).toBe(false);
    await comme(compte, (c) => c.query("select public.noter_consentement_sms(true)"));
    expect(await accord(client)).toEqual({ consentement_sms: true, date: true, source: "espace_client" });
    await comme(compte, (c) => c.query("select public.noter_consentement_sms(false)"));
    expect(await accord(client)).toEqual({ consentement_sms: false, date: false, source: null });
  });

  it("chacun pour soi : un visiteur ne peut rien noter, la table des accords reste fermée", async () => {
    let code: string | undefined;
    try {
      await anonyme((c) => c.query("select public.noter_consentement_sms(true)"));
    } catch (e) {
      code = codeErreur(e);
    }
    expect(code).toBe("42501");
    let lecture: string | undefined;
    try {
      await comme(admin, (c) => c.query("select * from prive.consentements_sms_comptes"));
    } catch (e) {
      lecture = codeErreur(e);
    }
    expect(lecture).toBe("42501");
  });
});
