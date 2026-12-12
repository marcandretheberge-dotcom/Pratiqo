import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { approvedMontevideoClip, stopCaption, stopEntryExercise, stopListening } from "../../lib/yo/spanish/montevideoListening";
import { initialTapProgress } from "../../lib/yo/practice/tapProgress";
import { matchesApprovedMontevideoBytes } from "../helpers/montevideoAudioScope";

test("the stop cues use the five approved Palacio masters, original Ana, and recorded Mercado guide", () => {
  const hashes = [
    "c53a469bfb2b1aa1ec4c030cd552124eb9a2a30763f9738e2b17634662d44961",
    "f73a56b111729ce8bdd965ef69b1c47127eba3b33c140c304f5c75f56b5b1da3",
    "56494a827847d57ac881e49a0826705b30d0fa458c69a17475eaeff0ef5eb6eb",
    "c01a4afe5f45be79bc12efd49a9ae52f85f27adf580d670e80997417aa31d5a6",
    "582d9e2f250cd52642ed3821ba31e419e1890447fca805637d147127958665ed",
    "d82b795d2fe5b85b78fdc33190b2eadd07e4e11f2debbce2779b0eda36d343d8",
  ];
  assert.deepEqual(stopListening("palacio-salvo").map(round =>
    createHash("sha256").update(readFileSync("public" + approvedMontevideoClip(round.cue!))).digest("hex")), hashes);
  assert.match(approvedMontevideoClip(stopListening("mercado-del-puerto")[0].cue!)!, /valeria-v1\/food\.mp3$/);
  assert.match(approvedMontevideoClip("La carne.")!, /carne\.mp3$/);
  assert.equal(approvedMontevideoClip("¿La carne?"), undefined);
  assert.equal(approvedMontevideoClip("Me llamo Leo. Soy de México."), undefined);
  assert.deepEqual(stopListening("palacio-salvo").map(round => stopCaption(round.cue!)?.speaker),
    ["Yoppo", "Ana", "Elena", "Yoppo", "Lucía", "Elena"]);
  assert.equal(stopCaption("Me llamo Ana. Soy de Canadá.")?.fr, "Je m’appelle Ana. Je viens du Canada.");
  assert.equal(stopCaption(stopListening("mercado-del-puerto")[0].cue!)?.speaker, "Yoppo");
  for (const { cue } of stopListening("palacio-salvo")) {
    const file = "public" + approvedMontevideoClip(cue!);
    const bytes = readFileSync(file);
    assert.ok(matchesApprovedMontevideoBytes(file, bytes));
    assert.ok(!matchesApprovedMontevideoBytes(file, bytes.subarray(1)));
    assert.ok(!matchesApprovedMontevideoBytes(file.replace(/[^/]+\.mp3$/, "unreviewed.mp3"), bytes));
  }
});

test("listening never resets the core game or skips an outstanding listening review", () => {
  const entry = (position: number, review: number[] = []) => stopEntryExercise("palacio-salvo", key =>
    key.endsWith(":voces") ? JSON.stringify({...initialTapProgress, position, review}) : null);
  assert.equal(entry(0), "voces");
  assert.equal(entry(6, [2]), "voces");
  assert.equal(entry(7, [2]), "core");
  assert.equal(stopEntryExercise("palacio-salvo", key => key.endsWith(":core") ? JSON.stringify(initialTapProgress) : null), "core");
  assert.equal(stopEntryExercise("mercado-del-puerto", () => {throw Error("no storage");}), "core");
});
