// These UI suites resume a known guest visit. Dedicated lifecycle tests
// start with an empty browser and must not use this fixture.
const id = "a1b2c3d4".repeat(4);
const meta = "pratiqo.voyage-visit.v1";
export const guestSaveKey = city => "visit:" + id + ":yopratiqo.public." + city + ".1";

export async function seedGuestVisit(page) {
  await page.addInitScript(({ id, meta }) => {
    if (localStorage.getItem(meta) !== null) return;
    document.cookie = "pratiqo_voyage=" + id + "; Path=/; SameSite=Lax";
    localStorage.setItem(meta, JSON.stringify({
      id, at: Date.now(), notice: true, offer: "done", owner: "", closed: false,
    }));
  }, { id, meta });
}

// Only the delayed-practice test skips ahead seven days. Keep that
// synthetic visit active across the jump without resetting any results.
export async function advancePracticeClock(page, at) {
  await page.clock.setFixedTime(new Date(at));
  await page.evaluate(({ id, meta }) => {
    const visit = JSON.parse(localStorage.getItem(meta));
    if (visit?.id !== id || visit.closed || visit.owner) throw Error("Unexpected guest visit");
    localStorage.setItem(meta, JSON.stringify({ ...visit, at: Date.now() }));
  }, { id, meta });
}

// Even a browser media request that escapes interception can reach only a
// disposable local 404 server. No DNS, external API or real account needed.
export async function localJourneyOrigin(t) {
  const { createServer } = await import("node:http");
  const { once } = await import("node:events");
  const server = createServer((_, res) => res.writeHead(404).end());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  return "http://127.0.0.1:" + server.address().port;
}
