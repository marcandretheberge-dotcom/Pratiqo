import assert from "node:assert/strict";
import type { Teacher, TeacherTeachingZone } from "@/types";
import { teachersInLandingMapArea } from "@/lib/landingTeacherMap";
import { applyRadiusFilter, buildTeacherSearchRows, sortRows } from "@/lib/teacherSearchEngine";
import { getTeacherMapCoords } from "@/lib/teacherTeachingZones";
import { cityCentre, matchTypedCity, withCityCentre } from "@/lib/teachers/cityLocation";

function test(name: string, fn: () => void) {
  fn();
  console.log(`ok - ${name}`);
}

const names = (text: string, region?: string) =>
  matchTypedCity(text, region).map((place) => `${place.name}, ${place.provinceCode}`);

test("a town is found however teachers type it", () => {
  for (const text of ["Saint-Georges", "st-georges", "St. Georges", "SAINT GEORGES", "Saint-Georges, QC", "Saint-Georges, Québec, Canada"]) {
    assert.deepEqual(names(text), ["Saint-Georges, QC"], text);
  }
  assert.deepEqual(names("Québec"), ["Québec, QC"], "Québec alone is the city, not the province");
  assert.deepEqual(names("Ste-Marie"), ["Sainte-Marie, QC"]);
});

test("a shared name is never guessed", () => {
  assert.deepEqual(names("St-Bruno"), ["Saint-Bruno-de-Montarville, QC", "Saint-Bruno, QC"]);
  assert.equal(cityCentre("St-Bruno"), null);
  assert.deepEqual(names("Saint-Bruno", "Montérégie"), ["Saint-Bruno-de-Montarville, QC"]);
  assert.deepEqual(names("Windsor", "Quebec"), ["Windsor, QC"]);
  assert.deepEqual(names("Windsor, ON"), ["Windsor, ON"]);
  assert.deepEqual(names("Hamilton", "QC"), [], "The province is never contradicted");
});

test("a list of towns gives the first one, and unknown text gives nothing", () => {
  assert.deepEqual(names("Beauceville, Ste-Marie, Rawdon", "Québec"), ["Beauceville, QC"]);
  for (const text of ["", "Rive-Sud", "123 rue Principale"]) assert.deepEqual(names(text), [], text);
});

const teacher = (over: Partial<Teacher>): Teacher => ({
  id: "fixture", name: "Fixture", discipline: "Aide aux devoirs", category: "Soutien scolaire", bio: "", imageUrl: "",
  rating: 0, reviews: 0, distance: 0, pricePerLesson: 40, availability: [], languages: [], levels: [], isVerified: false,
  teachingMode: "both", countryCode: "CA", location: { lat: 0, lng: 0 }, ...over,
} as Teacher);
const geo = { lat: 46.2166, lng: -70.7833 }; // Beauceville

test("a teacher with only a town appears on the map and in distance searches", () => {
  const saved = withCityCentre(teacher({ city: "Beauceville, Ste-Marie, Rawdon", region: "Québec" }));
  assert.ok(getTeacherMapCoords(saved));
  const around = { ne: { lat: 46.4, lng: -70.6 }, sw: { lat: 46, lng: -71 } };
  assert.equal(teachersInLandingMapArea([saved], around).length, 1);
  const rows = buildTeacherSearchRows([saved], { geo });
  assert.equal(applyRadiusFilter(rows, 10).length, 1);
});

test("a saved point, a shared name and another country are left alone", () => {
  const placed = teacher({ city: "Beauceville", location: { lat: 46.2, lng: -70.8 } });
  assert.equal(withCityCentre(placed), placed);
  for (const over of [{ city: "Saint-Bruno", region: "QC" }, { city: "Montréal", countryCode: "UY" }, { city: undefined }]) {
    assert.equal(getTeacherMapCoords(withCityCentre(teacher(over))), null);
  }
});

test("an unplaced teacher has no distance instead of thousands of km", () => {
  const unplaced = teacher({ id: "unplaced" });
  const near = teacher({ id: "near", location: { lat: 46.22, lng: -70.78 } });
  const far = teacher({ id: "far", location: { lat: 48.4, lng: -71.1 } });
  const rows = buildTeacherSearchRows([unplaced, far, near], { geo });
  assert.equal(rows[0].distanceKm, null);
  const order = sortRows(rows, { sortMode: "nearest" }).map((row) => row.teacher.id);
  assert.deepEqual(order, ["near", "far", "unplaced"]);
});

test("a zone without a point falls back to the teacher's own point", () => {
  const zone = { id: "z", teacherId: "fixture", labelPublic: "Rawdon", city: "Rawdon", countryCode: "CA", lat: null, lng: null,
    radiusKm: 10, zoneKind: "service_area", isPrimary: true, isActive: true, sortOrder: 0 } as unknown as TeacherTeachingZone;
  const [row] = buildTeacherSearchRows([teacher({ location: { lat: 46.22, lng: -70.78 }, teachingZones: [zone] })], { geo });
  assert.ok(row.distanceKm != null && row.distanceKm < 5);
});

console.log("PASS city-only teachers: spelling, shared names, map, radius, nearest-first");
