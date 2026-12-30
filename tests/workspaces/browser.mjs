// From the repo root, run "node tests/workspaces/preview.mjs --build",
// then "node tests/workspaces/preview.mjs" in a separate terminal.
import assert from "node:assert/strict";
import { chromium, devices } from "playwright";

const host = process.argv[2] || "127.0.0.1";
assert.match(host, /^(127\.0\.0\.1|192\.168\.\d+\.\d+)$/);
const base = "http://" + host + ":55638";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    ...devices["iPhone 14"], deviceScaleFactor: 1, serviceWorkers: "block",
  });
  await page.route("**/*", route =>
    route.request().url().startsWith(base + "/") ? route.continue() : route.abort());
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  const tabs = page.getByTestId("workspace-switch");
  const switchTo = async path => {
    await tabs.getByRole("link").click();
    await page.waitForURL(base + path);
  };
  const check = async (visible, absent) => {
    await page.getByText(visible).first().waitFor();
    if (absent) assert.equal(await page.getByText(absent).count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  };
  const teach = () => check("Camille", "Sofia Bianchi");
  const learn = () => check("Sofia Bianchi", "Camille Roy");
  const screenshot = name => page.screenshot({path: ".next/workspace-review/" + name + ".png"});

  await page.goto(base + "/dashboard");
  await teach();
  await screenshot("teach");
  await switchTo("/learn");
  await learn();
  await screenshot("learn");
  await page.reload();
  await learn();
  await page.locator('a[href="/cafe"]:visible').first().click();
  await check("AlexVoyage");
  await page.getByRole("link", { name: "Retour" }).click();
  await learn();
  await switchTo("/dashboard");
  await teach();

  // Messages, Profile and a teacher's page keep the side in use; the learning project stays.
  const side = () => tabs.locator('[aria-current="page"]').innerText();
  const visit = async path => { await page.locator(`a[href="${path}"]:visible`).last().click(); await page.waitForURL(base + path); };
  for (const [home, label] of [["/learn", "Apprendre"], ["/dashboard", "Enseigner"]]) {
    await page.goto(base + home);
    await visit("/messages");
    await page.getByTestId("shared").waitFor();
    assert.equal((await side()).trim(), label, "messages from " + home);
    await page.reload(); assert.equal((await side()).trim(), label, "after a reload");
    await page.goto(base + "/teacher/profile/language");
    assert.equal((await side()).trim(), label, "a teacher's page from " + home);
  }
  await page.goto(base + "/learn");
  await check("Italien");
  await visit("/profile");
  await check("Italien");
  assert.equal((await side()).trim(), "Apprendre");
  await page.locator('a[href="/student/learners"]:visible').first().waitFor();
  await screenshot("profile");
  // Until the database rule is applied, the project is simply absent: no error, no empty form.
  await page.evaluate(() => sessionStorage.setItem("projectRule", "off"));
  await page.reload(); await page.locator('a[href="/student/learners"]:visible').first().waitFor(); await page.waitForTimeout(300);
  assert.equal(await page.getByText("Italien").count(), 0);
  assert.equal(await page.getByRole("button", { name: /Réessayer|Commencer/ }).count(), 0);
  await page.evaluate(() => sessionStorage.removeItem("projectRule"));
  await page.goto(base + "/dashboard"); await teach();

  const scenario = page.getByLabel("Scenario");
  await scenario.selectOption("student");
  await learn();
  assert.equal(await tabs.count(), 0, "a learner keeps the regular menu");
  await page.getByTestId("become-teacher").click();
  await page.waitForURL(base + "/teach");
  assert.equal(await tabs.count(), 0);
  await check("Ton profil Café ne change pas.");
  assert.ok(await page.getByTestId("teacher-minimal-submit").isDisabled());
  await screenshot("register");
  await page.locator('a[href="/dashboard"]:visible').first().click();
  await page.waitForURL(base + "/dashboard");
  await learn();
  await scenario.selectOption("teacher");
  await teach();
  assert.equal(await page.getByTestId("become-teacher").count(), 0);
  await switchTo("/learn");
  await check("Choisir mon compagnon", "Sofia Bianchi");
  await screenshot("first");
  await switchTo("/dashboard");
  await teach();

  await page.goto(base + "/profile");
  await page.waitForURL(base + "/dashboard");
  await scenario.selectOption("both");
  await page.waitForLoadState("load");
  await page.setViewportSize({width: 1366, height: 866});
  for (const [lang, label, other] of [["en","Learn","Teach"], ["es","Aprender","Enseñar"]]) {
    await page.getByLabel("Language", { exact: true }).selectOption(lang);
    await tabs.getByRole("link", { name: label, exact: true }).waitFor();
    await switchTo("/learn");
    await learn();
    await screenshot("desktop-" + lang);
    await tabs.getByRole("link", { name: other, exact: true }).waitFor();
    await switchTo("/dashboard");
    await teach();
  }
  assert.equal(await page.evaluate(() => sessionStorage.getItem("writes")), null, "changing view saves nothing");
  assert.deepEqual(errors, []);
  console.log("PASS: workspaces, reload, Café return, new profiles, FR/EN/ES.");
} finally {
  await browser.close();
}
