import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// This is a publication boundary, not a client-side lock on the rest of the course.
for (const city of ["bologne", "montevideo"]) {
  test(`${city}: only week one and its assets are public`, () => {
    const dir = join(process.cwd(), "public/voyages", city);
    const raw = readFileSync(join(dir, "week.js"), "utf8").trim();
    const prefix = "window.weekData=";
    assert.ok(raw.startsWith(prefix) && raw.endsWith(";"));
    assert.doesNotMatch(raw, /data:audio|data:image|\.codex|\.claude|file:\/\/|[A-Z]:\\\\/);
    const course = JSON.parse(raw.slice(prefix.length, -1));
    assert.equal(course.weeks.length, 1);
    const [week] = course.weeks;
    assert.equal(week.week, 1);
    assert.equal(week.days.length, 5);
    assert.equal(week.quiz.length, 6);
    assert.equal(course.sessions.length, 5);
    for (const steps of course.sessions as { kind: string; identify?: boolean }[][]) {
      const closed = steps.filter(step => step.kind !== "note");
      const produced = closed.filter(step => !step.identify && ["tiles", "type"].includes(step.kind));
      assert.ok(closed.length && produced.length / closed.length >= 0.6, "guided production below 60%");
    }
    assert.equal(course.oral, undefined);
    for (const day of week.days) {
      for (const [, id] of day.listen) {
        const track = course.audio[course.clips[id].text];
        assert.ok(Number.isInteger(track) && course.tracks[track], id);
      }
    }
    const first = course.sessions[0][0];
    assert.ok(course.tracks[course.audio[first.voice]]);
    if (city === "bologne") {
      assert.ok(course.tracks[course.audio[course.duoKey]]);
      for (const line of ["Buongiorno, Nina!", "Ci vediamo lì?"]) {
        assert.ok(course.tracks[course.audio[line]], line);
      }
    }
    const practice = readFileSync(join(dir, "practice-data.js"), "utf8").trim();
    const vocab = JSON.parse(practice.slice("window.yoPracticeData=".length, -1));
    assert.deepEqual(Object.keys(vocab).sort(), ["scene", "topics"]);
    assert.doesNotMatch(practice, /data:audio|data:image|\.mp3|file:\/\/|\.cache|native\.js|\.semester/);
    const allowed = new Set(["index.html", "week.js", "voyage.js", "practice-data.js", week.image, "audio",
      "cahier.pdf", "corrige.pdf", "fiche-a.pdf", "fiche-b.pdf"]);
    if (city === "montevideo") allowed.add("repetis.mp4");
    else {
      const cover = readFileSync(join(dir, "voyage.js"), "utf8").match(/portiques-[a-f0-9]+\.webp/);
      assert.ok(cover);
      allowed.add(cover[0]);
    }
    assert.deepEqual(new Set(readdirSync(dir)), allowed);
    assert.deepEqual(new Set(readdirSync(join(dir, "audio")).map(f => "audio/" + f)), new Set(course.tracks));
    for (const track of course.tracks) {
      assert.match(track, /^audio\/[a-f0-9]{12}\.mp3$/);
      assert.ok(statSync(join(dir, track)).size > 1024);
    }
  });
}
