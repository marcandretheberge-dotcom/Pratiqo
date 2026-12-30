import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

// A legal text and the lesson it describes often change together: the privacy policy and
// the guest notice, for example. Lesson files may therefore change next to a legal text,
// but only as lessons. Nothing about money, private data or services may travel with them.
// Every other restricted area (payments, migrations, bookings, SEO, audio files…) keeps its own rule.
const lesson = /^(?:app|components|lib)\/yo\/.+\.(?:tsx?|css|json)$/;
// These folders also hold purchases and passes. They are not lessons, whatever the change.
const paid = /\/pass(?:Pilot)?\/|premium|unlock|checkout|wallet|purchase|billing|entitle/i;

const modules = /^(?:stripe|@stripe\/.+|openai|resend|nodemailer|@supabase\/.+|(?:node:)?child_process|lib\/(?:supabase|supabaseAdmin|payments|pricing|commissions|tax|rls|security|email|seo|stripe[^/]*|auth\/admin)(?:\/.+)?|app\/api\/.+)$/;
const words: [string, RegExp][] = [
  ["a secret or server setting", /\b[A-Z0-9_]*(?:SECRET|SERVICE_ROLE|API_KEY|PRIVATE_KEY)[A-Z0-9_]*\b|\bSTRIPE_[A-Z0-9_]+/g],
  ["server code", /["']use server["']/g],
  ["a call to a paid, booking or administration service", /\/api\/(?:stripe|payments|payouts|refunds|bookings|admin|cron|webhooks?|[\w/-]*checkout)\b/gi],
  ["a price", /\b(?:price|prod)_[A-Za-z0-9]{6,}|\b(?:unit_amount|amount_cents|price_cents)\b|\d+[.,]\d{2}\s*(?:\$|€|CAD\b|USD\b|EUR\b)|(?:\$|€)\s?\d+[.,]\d{2}/g],
  ["code built from text", /\beval\s*\(|\bnew\s+Function\s*\(/g],
];

/** Everything in a lesson file that is not a lesson's business, one entry per use. */
function uses(file: string, source: string): string[] {
  const found = words.flatMap(([what, re]) => [...source.matchAll(re)].map(hit => what + ": " + hit[0]));
  if (!/\.tsx?$/.test(file)) return found;
  const name = (specifier: string) => {
    const path = specifier.startsWith(".") ? join(file, "..", specifier).replaceAll("\\", "/") : specifier.replace(/^@\//, "");
    if (modules.test(path)) found.push("a reserved module: " + path);
  };
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) name(node.moduleSpecifier.text);
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(node.expression) && node.expression.text === "require")) {
      const [target] = node.arguments;
      if (target && ts.isStringLiteralLike(target)) name(target.text); else found.push("a module chosen while running");
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  return found;
}

/**
 * What a change adds to a lesson file beyond a lesson. Null when the file is not only a lesson
 * (it already reaches payments, accounts, bookings or secrets): the full ban applies to it.
 */
export function addedToLesson(file: string, before: string, after: string): string[] | null {
  if (!lesson.test(file) || paid.test(file) || file.includes("..")) return null;
  const known = uses(file, before);
  // Prices already in a text can stay: many lessons are about ordering a coffee.
  if (known.some(use => !use.startsWith("a price: ") || /_/.test(use))) return null;
  return uses(file, after).filter(use => { const at = known.indexOf(use); if (at < 0) return true; known.splice(at, 1); return false; });
}

/** The same, for a file of this branch compared with main. */
export function lessonChangeAgainstMain(file: string): string[] | null {
  if (!lesson.test(file) || paid.test(file)) return null;
  const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  const base = git("merge-base", "HEAD", "origin/main").trim();
  // A file that is new on this branch is all new.
  const before = git("ls-tree", "--name-only", base, "--", file).trim() ? git("show", base + ":" + file) : "";
  return addedToLesson(file, before, existsSync(file) ? readFileSync(file, "utf8") : "");
}
