// Minimal read-only PostgREST fixture for the production Next.js server in CI.
// One published teacher makes profile, city, subject and empty-supply tests distinct.
import { createServer } from "node:http";

const teacher = {
  id: "10000000-0000-4000-8000-000000000001",
  user_id: "20000000-0000-4000-8000-000000000001",
  name: "Camille Exemple",
  bio: "Cours de français pour adultes avec exercices de conversation et de lecture.",
  discipline: "Français", category: "Langues", city: "Saint-Georges",
  region: "Chaudière-Appalaches", country_code: "CA", teaching_mode: "both",
  timezone: "America/Toronto", price_per_lesson: 35, rating: 0, reviews: 0,
  is_public: true, is_demo: false, marketplace_discovery_opt_out: false,
  public_profile_enabled: true, search_indexing_consent: true,
  public_profile_slug: "camille-exemple-francais-saint-georges",
  public_profile_last_indexable_at: "2026-01-01T00:00:00Z",
};

const tables = new Map([
  ["teachers", [teacher]], ["teachers_public", [teacher]],
  ["profiles", [{ id: teacher.user_id, is_active: true, teacher_onboarding_complete: true }]],
  ["teacher_disciplines", [{ teacher_id: teacher.id, discipline_id: "francais", specialite: "Français" }]],
  ...["teacher_teaching_zones_public", "blog_posts", "bookings", "blocked_slots",
    "teacher_weekly_availability_intervals", "teacher_schedule_exceptions",
    "planned_package_session_holds"].map(name => [name, []]),
]);

createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const table = url.pathname.match(/^\/rest\/v1\/(\w+)$/)?.[1];
  if (req.method !== "GET" || !tables.has(table)) {
    console.error("Unsupported fixture request", req.method, url.pathname);
    res.writeHead(404).end();
    return;
  }
  const rows = tables.get(table).filter(row => {
    for (const [field, filter] of url.searchParams) {
      if (filter.startsWith("eq.") && String(row[field]) !== filter.slice(3)) return false;
      if (filter.startsWith("in.(") && !filter.slice(4, -1).split(",").includes(row[field])) return false;
      if (filter === "not.is.null" && row[field] == null) return false;
    }
    return true;
  });
  res.writeHead(200, {
    "Content-Type": "application/json",
    "Content-Range": rows.length ? "0-0/1" : "*/0",
  });
  res.end(JSON.stringify(req.headers.accept?.includes("vnd.pgrst.object") ? rows[0] ?? null : rows));
}).listen(54321, "127.0.0.1");
