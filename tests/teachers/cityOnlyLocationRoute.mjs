import assert from "node:assert/strict";
import { build } from "esbuild";
import Module from "node:module";
import path from "node:path";

// Runs the real save handlers. Only sign-in, the database and the geocoder are replaced.
const state = { updates: null, zones: null, geocoder: null, asked: [] };
globalThis.__cityTest = {
  createClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: "owner" } }, error: null }) } }),
  getSupabaseAdmin: () => ({
    from: () => ({
      select() { return this; },
      update(value) { state.updates = value; return this; },
      eq() { return this; },
      async maybeSingle() { return { data: { id: "own-teacher", location: { private: { address_line1: "9 rue Ancienne", postal_code: "G5Y 1A1" } } }, error: null }; },
      then(resolve) { resolve({ error: null }); },
    }),
    async rpc(_name, args) { state.zones = args.p_zones; return { data: [], error: null }; },
  }),
};
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.invalid";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "synthetic";
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  state.asked.push(new URL(String(url)).searchParams);
  if (!state.geocoder) throw new Error("geocoder down");
  return Response.json(state.geocoder);
};

const boundaries = { name: "boundaries", setup(b) {
  b.onResolve({ filter: /^(@supabase\/supabase-js|@\/lib\/supabaseAdmin)$/ }, (a) => ({ path: a.path, namespace: "mock" }));
  b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => {
    const name = a.path.includes("supabase-js") ? "createClient" : "getSupabaseAdmin";
    return { contents: `export const ${name} = globalThis.__cityTest.${name};` };
  });
} };
async function handler(entry) {
  const out = await build({ entryPoints: [entry], bundle: true, platform: "node", format: "cjs", write: false, external: ["next/server", "zod"], plugins: [boundaries] });
  const filename = path.resolve("tests/teachers/city-only-runtime.cjs");
  const mod = new Module(filename);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod._compile(out.outputFiles[0].text, filename);
  return mod.exports;
}
const json = (method, body) => new Request("https://example.invalid/api", { method, headers: { authorization: "Bearer valid" }, body: JSON.stringify(body) });
const km = (a, lat, lng) => Math.hypot((a.lat - lat) * 111, (a.lng - lng) * 111 * Math.cos((lat * Math.PI) / 180));

async function main() {
  const { POST } = await handler("app/api/teacher/location/verify/route.ts");
  async function save(body, geocoder = null) {
    Object.assign(state, { updates: null, geocoder, asked: [] });
    const response = await POST(json("POST", body));
    return { status: response.status, body: await response.json(), saved: state.updates };
  }

  // The reported bug: only a town, typed in the address box.
  let r = await save({ address_line1: "st-georges", country_code: "CA" });
  assert.equal(r.status, 200);
  assert.deepEqual([r.saved.city, r.saved.region, r.saved.country_code], ["Saint-Georges", "QC", "CA"]);
  assert.ok(km(r.saved.location.public, 46.1167, -70.6667) < 1.5, "pinned within about 1 km of the town's centre");
  assert.equal(r.saved.location.private.address_line1, undefined, "the old street address does not follow the teacher to a new town");
  assert.equal(r.saved.location.private.postal_code, undefined);
  assert.equal(state.asked.length, 0, "a known town does not depend on the geocoder");

  // A shared name: ask, save nothing. The teacher's choice is then saved as is.
  r = await save({ address_line1: "St-Bruno" });
  assert.equal(r.status, 409);
  assert.equal(r.saved, null);
  assert.deepEqual(r.body.choices.map((c) => [c.city, c.area]), [["Saint-Bruno-de-Montarville", "Montérégie"], ["Saint-Bruno", "Saguenay-Lac-Saint-Jean"]]);
  const lacSaintJean = r.body.choices[1];
  r = await save({ ...lacSaintJean, country_code: "CA" });
  assert.equal(r.status, 200);
  assert.ok(km(r.saved.location.public, 48.4667, -71.6667) < 1.5);

  // Three towns in the city field, with the geocoder down: the text stays, the pin goes to the first town.
  r = await save({ city: "Beauceville, Ste-Marie, Rawdon", region: "Québec", country_code: "CA" });
  assert.equal(r.saved.city, "Beauceville, Ste-Marie, Rawdon");
  assert.ok(km(r.saved.location.public, 46.2166, -70.7833) < 1.5);

  // A town outside our list: the geocoder fills in the province.
  const rawdon = [{ lat: "46.05", lon: "-73.72", display_name: "Rawdon, Matawinie, Lanaudière, Québec, Canada", address: { town: "Rawdon", state: "Québec", "ISO3166-2-lvl4": "CA-QC" } }];
  r = await save({ address_line1: "rawdon" }, rawdon);
  assert.deepEqual([r.status, r.saved.city, r.saved.region], [200, "Rawdon", "QC"]);
  assert.equal(state.asked[0].get("countrycodes"), "ca");
  assert.equal(state.asked[0].get("featureType"), "settlement", "a town name must not match a street");

  // A full address typed without choosing a suggestion.
  const street = [{ lat: "46.12", lon: "-70.67", display_name: "123, 1re Avenue, Saint-Georges", address: { city: "Saint-Georges", "ISO3166-2-lvl4": "CA-QC" } }];
  r = await save({ address_line1: "123 1re Avenue, Saint-Georges" }, street);
  assert.deepEqual([r.status, r.saved.city, r.saved.location.private.address_line1], [200, "Saint-Georges", "123 1re Avenue, Saint-Georges"]);
  assert.equal(state.asked[0].get("featureType"), null);
  assert.ok(!JSON.stringify([r.body, r.saved.location.public]).includes("1re Avenue"), "the street stays private");
  // Same address while the geocoder is down: still on the map, at the town.
  r = await save({ address_line1: "123 1re Avenue, Saint-Georges" });
  assert.deepEqual([r.status, r.saved.city], [200, "Saint-Georges"]);
  assert.ok(r.saved.location.public.lat);

  // Nothing usable: a clear reason, and nothing saved.
  for (const [body, code] of [[{}, "city_required"], [{ address_line1: "zzzz" }, "city_not_found"]]) {
    r = await save(body, []);
    assert.deepEqual([r.status, r.body.code, r.saved], [400, code, null]);
  }
  r = await save({ address_line1: "Montevideo", country_code: "UY" });
  assert.deepEqual([r.status, r.saved], [403, null], "unsupported countries stay closed");

  // Extra teaching zones only ask for a town.
  const { PUT } = await handler("app/api/teacher/teaching-zones/route.ts");
  const zone = (city, extra = {}) => ({ labelPublic: city, city, region: "QC", countryCode: "CA", lat: null, lng: null, ...extra });
  assert.equal((await PUT(json("PUT", { zones: [zone("Beauceville", { isPrimary: true }), zone("Saint-Bruno"), zone("Lévis", { lat: 46.7, lng: -71.28 })] }))).status, 200);
  assert.ok(km({ lat: state.zones[0].lat_public, lng: state.zones[0].lng_public }, 46.2166, -70.7833) < 1.5);
  assert.equal(state.zones[1].lat_public, null, "a shared name is not guessed");
  assert.deepEqual([state.zones[2].lat_public, state.zones[2].lng_public], [46.7, -71.28], "a saved point is kept");

  console.log("PASS city-only save: known town, shared name, several towns, geocoded town, typed address, outage, clear errors, zones");
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => { globalThis.fetch = realFetch; delete globalThis.__cityTest; });
