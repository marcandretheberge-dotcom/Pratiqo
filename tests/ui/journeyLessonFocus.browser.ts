import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

async function main() {
  const browser = await (process.env.QA_ENGINE === "webkit" ? webkit : chromium).launch({
    executablePath: process.env.QA_EXECUTABLE,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const base = process.env.PRODUCT_QA_URL ?? "http://127.0.0.1:54859";
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(base + "/yo/langues/espagnol/cours/uruguay/arrivee?lang=fr", {timeout: 120000});
    const frame = page.locator("dialog.journey-frame:modal");
    const check = frame.getByRole("button", {name: "Vérifier", exact: true});
    await frame.waitFor({timeout: 60000});
    assert.equal(await check.isEnabled(), false);
    await frame.getByRole("button", {name: "Lima", exact: true}).click();
    assert.equal(await frame.getByText("Pas tout à fait.", {exact: false}).count(), 0);
    await check.click();
    await frame.getByText("Pas tout à fait.", {exact: false}).waitFor();
    await frame.getByRole("button", {name: "Montevideo", exact: true}).click();
    await check.click();
    const next = frame.getByRole("button", {name: "Poursuivre le voyage", exact: true});
    await next.waitFor();
    const box = await next.boundingBox();
    assert.ok(box && box.height >= 44 && box.y >= 0 && box.y + box.height <= 845);
    await page.reload();
    await next.click();
    await frame.getByRole("heading", {name: "Por la ventanilla"}).first().waitFor();
    await frame.getByRole("button", {name: "Quitter le mode concentration"}).click();
    await page.getByRole("button", {name: "Reprendre la leçon"}).click();
    assert.equal(await frame.locator("progress").getAttribute("value"), "2");
    assert.deepEqual(errors, []);
    console.log("PASS Montevideo: selection, wrong answer, retry, checked reload, advancement, exit/resume, mobile footer");
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
