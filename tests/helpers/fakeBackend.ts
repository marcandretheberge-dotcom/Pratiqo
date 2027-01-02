/**
 * In-memory stand-in for Supabase (PostgREST + Auth) and Resend, installed on
 * `globalThis.fetch`. It lets a test run a real route handler without any
 * network: a request to an unknown host throws.
 *
 * Each PATCH is applied in one synchronous step, like a single-row UPDATE in
 * Postgres: of two identical conditional updates, only the first matches.
 */

export type Row = Record<string, unknown>;

export type SentEmail = { to: string; subject: string; html: string };

const SUPABASE_URL = "https://fake-project.supabase.test";

function matches(row: Row, params: URLSearchParams): boolean {
  for (const [column, condition] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns", "or"].includes(column)) continue;
    const dot = condition.indexOf(".");
    const operator = condition.slice(0, dot);
    const expected = condition.slice(dot + 1);
    const actual = row[column] == null ? null : String(row[column]);
    if (operator === "eq" && actual !== expected) return false;
    if (operator === "neq" && actual === expected) return false;
    if (operator === "in" && !expected.slice(1, -1).split(",").map((v) => v.replace(/^"|"$/g, "")).includes(actual ?? "")) {
      return false;
    }
    if (operator === "is" && !(expected === "null" && actual === null)) return false;
    if (!["eq", "neq", "in", "is"].includes(operator)) throw new Error(`fakeBackend: unsupported filter ${column}=${condition}`);
  }
  return true;
}

export class FakeBackend {
  tables: Record<string, Row[]> = {};
  emails: SentEmail[] = [];
  /** Access token -> user returned by Supabase Auth. */
  sessions: Record<string, Row> = {};
  /** Runs before each database request: delay it, or return an error to send back. */
  beforeRequest: (request: { method: string; table: string; params: URLSearchParams }) => Promise<string | void> =
    async () => undefined;

  private readonly realFetch = globalThis.fetch;

  install(): void {
    process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fake-anon-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "fake-service-key";
    process.env.RESEND_API_KEY = "re_fake";
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => this.handle(new Request(input, init))) as typeof fetch;
  }

  uninstall(): void {
    globalThis.fetch = this.realFetch;
  }

  rows(table: string): Row[] {
    return (this.tables[table] ??= []);
  }

  private async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.host === "api.resend.com") {
      const body = (await request.json()) as SentEmail;
      this.emails.push({ to: String(body.to), subject: body.subject, html: body.html });
      return Response.json({ id: `email_${this.emails.length}` });
    }
    if (url.origin !== SUPABASE_URL) throw new Error(`fakeBackend: unexpected network call to ${url.host}`);

    if (url.pathname === "/auth/v1/user") {
      const user = this.sessions[(request.headers.get("authorization") ?? "").replace(/^Bearer /, "")];
      return user ? Response.json(user) : Response.json({ message: "invalid token" }, { status: 401 });
    }

    const table = url.pathname.replace("/rest/v1/", "");
    const failure = await this.beforeRequest({ method: request.method, table, params: url.searchParams });
    if (failure) return Response.json({ message: failure, code: "XX000" }, { status: 500 });

    const body = request.method === "GET" || request.method === "HEAD" ? null : ((await request.json()) as Row | Row[]);
    const all = this.rows(table);
    let result: Row[];

    if (request.method === "PATCH") {
      result = all.filter((row) => matches(row, url.searchParams));
      for (const row of result) Object.assign(row, body);
    } else if (request.method === "POST") {
      const key = url.searchParams.get("on_conflict");
      result = [body].flat().map((values) => {
        const existing = key ? all.find((row) => row[key] === (values as Row)[key]) : undefined;
        if (existing) return Object.assign(existing, values);
        const created = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...(values as Row) };
        all.push(created);
        return created;
      });
    } else {
      result = all.filter((row) => matches(row, url.searchParams));
    }

    if (!(request.headers.get("accept") ?? "").includes("vnd.pgrst.object")) return Response.json(result);
    return result.length === 1
      ? Response.json(result[0])
      : Response.json({ code: "PGRST116", message: "not a single row", details: `${result.length} rows` }, { status: 406 });
  }
}
