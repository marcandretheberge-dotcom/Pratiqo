import assert from "node:assert/strict";
import { playPrimer } from "./koreanPrimerFlow";
import { chromium, type Page } from "playwright";
import { koreanCheckpoint, koreanRounds, koreanStops } from "../../lib/yo/korean/course";
import type { TapRound } from "../../lib/yo/practice/tapRounds";

async function play(page: Page, round: TapRound, miss = false) {
  if (round.kind === "tiles") {
    for (const piece of round.pieces) {
      await page.locator(".yt-tiles").getByRole("button", { name: piece, exact: true }).click();
    }
    await page.getByRole("button", { name: "Check", exact: true }).click();
  } else {
    const options = page.locator(".yt-options");
    if (miss) {
      await options.getByRole("button", { name: round.alternatives[0], exact: true }).click();
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await page.locator(".yt-hint").waitFor();
    }
    await options.getByRole("button", { name: round.answer, exact: true }).click();
    await page.getByRole("button", { name: "Check", exact: true }).click();
  }
  await page.locator(".yt-feedback").getByRole("button", { name: "Continue", exact: true }).click();
  await page.clock.fastForward(301);
}

async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const base = process.env.PRODUCT_QA_URL || "http://127.0.0.1:3510";
    page.setDefaultTimeout(45000);
    await page.addInitScript(() => localStorage.setItem("yo.practice.auto-next.v1", "off"));
    await page.clock.install();
    await page.goto(base + "/yo/langues/coreen?lang=en");
    await page.getByTestId("cookie-consent-banner").getByRole("button").nth(1).click();
    await page.getByRole("link", { name: "Start learning now", exact: true }).click();
    await playPrimer(page,false);
    for (const [i, stop] of koreanStops.entries()) {
      await page.getByRole("heading", { name: stop.title.en, exact: true }).waitFor();
      await page.getByRole("button", { name: "Start exercise", exact: true }).click();
      for (const round of koreanRounds(stop)) await play(page, round);
      if (i === 0) {
        await page.getByRole("link", { name: "Back to course" }).click();
        await page.getByRole("link", { name: "Continue my journey" }).click();
      } else {
        await page.locator(".yo-tap-complete").getByRole("link").click();
      }
    }
    await page.getByRole("button", { name: "Start exercise", exact: true }).click();
    for (const [i, round] of koreanCheckpoint.entries()) await play(page, round, i === 0);
    await play(page, koreanCheckpoint[0]);
    const result = page.getByTestId("yo-checkpoint-result");
    await result.waitFor();
    assert.match(await result.innerText(), /11\/12/);
    await page.reload();
    await result.waitFor();
    assert.match(await result.innerText(), /11\/12/);
    await page.getByRole("link", { name: "Review the journey" }).click();
    await page.getByRole("link", { name: "Review my checkpoint" }).click();
    await result.waitFor();
    console.log("Mobile Korean: 12 stops, resume, final 11/12, result after reload");
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
