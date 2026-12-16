import { test, expect, type Page } from "@playwright/test";
async function connecter(page: Page, email: string, mdp: string) {
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(mdp);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/connexion"));
}
/** Photo d'un produit : choisie dans le catalogue, ouverte en grand sur /paniers, fermée par la croix. */
test("photo d'un produit : en grand par-dessus la page, fermée par la croix", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  await connecter(page, "admin@demo.fr", "demo-demo-demo");
  await page.goto("/reglages/catalogue");
  await page
    .getByRole("link", { name: /Confiture artisanale – fraise/ })
    .first()
    .click();
  await page.waitForLoadState("networkidle");
  await page
    .getByLabel("Photo (facultatif)")
    .selectOption({ label: "Confiture fraise" });
  await expect(
    page.getByRole("button", { name: /Voir la photo/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.waitForURL(/\/reglages\/catalogue$/);
  await page.context().clearCookies();
  await page.goto("/paniers");
  await page
    .getByRole("button", {
      name: /Voir la photo : Confiture artisanale – fraise/,
    })
    .click();
  const fenetre = page.getByRole("dialog", { name: /fraise/ });
  await expect(fenetre).toBeVisible();
  if (process.env.CAPTURE_PHOTO)
    await page.screenshot({ path: process.env.CAPTURE_PHOTO });
  await fenetre.getByRole("button", { name: "Fermer la photo" }).click();
  await expect(fenetre).toBeHidden();
  await expect(page).toHaveURL(/\/paniers$/);
  await ctx.close();
});
