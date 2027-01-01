import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { auditItalian, renderItalianReport } from "./italian-four-strands-report";

const { values } = parseArgs({ options: {
  json: { type: "boolean" }, strict: { type: "boolean" },
  date: { type: "string" }, revision: { type: "string" },
} });
const date = values.date ?? new Date().toISOString().slice(0, 10);
const revision = values.revision ?? execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
const report = auditItalian();
process.stdout.write(values.json ? JSON.stringify({ date, revision, ...report }, null, 2) + "\n"
  : renderItalianReport(report, date, revision));
if (report.diagnostics.length || (values.strict && (!report.families.complete ||
  report.pendingLessons.some(l => l.reason === "missing lesson annotation") ||
  report.descriptors.some(d => !d.lessons.length || !d.evidenceIds.length)))) process.exitCode = 1;
