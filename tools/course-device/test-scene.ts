import assert from "node:assert/strict";
import type { Page } from "playwright";
import type { ActivityRecord } from "../../lib/yo/italian/course/courseProgress";

/** Exercise the same mobile unit on the web and in the private, network-disabled package. */
export async function checkSpanishScene(page: Page, readResult: () => Promise<ActivityRecord | undefined>) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Choisir ma réplique").waitFor();
  assert.doesNotMatch(await page.locator("body").innerText(), /cache le modèle|joue la scène à voix haute|je transmets le message/i);
  await button("Choisir ma réplique").click();
  await page.getByText("Hola, soy Lucía. ¿Cómo te llamas?", { exact: true }).waitFor();
  assert.equal(await readResult(), undefined);
  assert.ok(await button("Vérifier").isDisabled());
  await button("Vivo en Canadá.").click();
  await button("Vérifier").click();
  await page.getByRole("status").filter({ hasText: /La question porte sur le nom/ }).waitFor();
  assert.ok(!(await readResult())?.completed);
  assert.equal(await button("Poursuivre la conversation").count(), 0);
  await button("Me llamo Elena.").click();
  await button("Vérifier").click();
  await button("Poursuivre la conversation").click();
  await page.getByText("Vivo en Montevideo. ¿Y tú?", { exact: true }).waitFor();
  assert.ok(!(await readResult())?.completed);
  await button("Vivo en Montevideo también.").click();
  await button("Vérifier").click();
  await page.getByText("Conversation réussie", { exact: true }).waitFor();
  await button("Continuer").click();
  await page.getByRole("heading", { name: "Les paires de Yoppo" }).waitFor();
  const result = await readResult();
  assert.ok(result?.completed && !result.independent);
  assert.equal(result.attempts, 2);
}
