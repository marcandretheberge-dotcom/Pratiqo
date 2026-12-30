// A lesson may change next to a legal text. Nothing else may travel with it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { addedToLesson } from "../helpers/yoLessonScope";

const file = "components/yo/GuestVisit.tsx";
const lesson = 'import Link from "next/link";\nimport { missionDone } from "@/lib/yo/guestVisit";\nexport const a = () => <Link href="/yo">Leçon 1</Link>;\n';

test("a lesson change passes: words, pictures, other lessons", () => {
  assert.deepEqual(addedToLesson(file, "", lesson), []);
  assert.deepEqual(addedToLesson(file, lesson, lesson.replace("Leçon 1", "Leçon 2") + 'import x from "../practice/TapGame";'), []);
  assert.deepEqual(addedToLesson("components/yo/guestVisit.css", "", ".a { width: 12.50px }"), []);
  assert.deepEqual(addedToLesson("lib/yo/shared/content/coreen.json", "{}", '{"prix":"Combien ça coûte?"}'), []);
});

test("money, private data, services and hidden code don't travel with a lesson", () => {
  for (const added of [
    'import Stripe from "stripe";', 'import { charge } from "@/lib/payments/charge";', 'import { charge } from "../../lib/payments/charge";', 'export { tax } from "@/lib/tax/rates";',
    'import { getSupabaseAdmin } from "@/lib/supabaseAdmin";', 'import { getSupabaseClient } from "@/lib/supabase";', 'import { createClient } from "@supabase/supabase-js";',
    'import { send } from "@/lib/email/send";', 'import { POST } from "@/app/api/bookings/route";', 'import { schema } from "@/lib/seo/jsonLd";', 'import OpenAI from "openai";',
    'const m = import("@/lib/supabaseAdmin");', 'const m = import(`@/lib/payments/${name}`);', 'const m = require("stripe");', 'const m = import(name);',
    'fetch("/api/stripe/pro/checkout");', 'fetch("/api/bookings/1/cancel");', 'fetch("/api/admin/users");', 'fetch("/api/yo/checkout");',
    'const k = process.env.SUPABASE_SERVICE_ROLE_KEY;', 'const k = process.env.STRIPE_PRO_MONTHLY_PRICE_ID;', 'const k = process.env.OPENAI_API_KEY;',
    '"use server";', 'const p = "39,99 $";', 'const p = "$39.99";', 'const p = "price_1AbCdEfGh";', 'const line = { unit_amount: 100 };', 'eval("1");', 'new Function("return 1");',
  ]) assert.ok(addedToLesson(file, lesson, lesson + added)!.length > 0, added);
  // A price already in a lesson can stay. One more is this change's doing.
  const menu = lesson + 'const menu = "3,50 €";';
  assert.deepEqual(addedToLesson(file, menu, menu + "// a comment"), []);
  assert.equal(addedToLesson(file, menu, menu + 'const again = "3,50 €";')?.length, 1);
});

test("everything that is not a lesson keeps its own rule", () => {
  // A file that already reaches accounts, bookings or payments is not only a lesson: even a comment is refused.
  for (const already of ['import { getSupabaseClient } from "@/lib/supabase";', 'fetch("/api/bookings/1");', "process.env.OPENAI_API_KEY;", '"use server";', "const line = { unit_amount: 100 };"]) {
    assert.equal(addedToLesson(file, lesson + already, lesson + already + "// a comment"), null, already);
    assert.equal(addedToLesson(file, lesson + already, lesson), null, already);
  }
  for (const real of ["components/yo/YoStudentCompanionCard.tsx", "lib/yo/speech/server.ts", "lib/yo/passPilot/stripe.server.ts", "lib/yo/passPilot/wallet.ts", "lib/yo/yopratiqoPremiumCheckout.ts", "components/yo/YoUnlockCard.tsx", "components/yo/italian/pass/SharedPassBalance.tsx"]) {
    const source = readFileSync(real, "utf8"); assert.equal(addedToLesson(real, source, source + "\n// a comment"), null, real);
  }
  for (const other of ["app/api/stripe/checkout/route.ts", "app/api/yo/progress/route.ts", "lib/payments/connect.ts", "supabase/migrations/1.sql", "app/sitemap.ts", "lib/seo/jsonLd.ts",
    "app/(app)/booking/page.tsx", "public/audio/yo/a.mp3", "components/yo/a.mp3", "components/yo/../payments/a.ts", "lib/yopratiqo/a.ts", "content/legal/terms.fr.md"]) {
    assert.equal(addedToLesson(other, "", "// anything"), null, other);
  }
});
