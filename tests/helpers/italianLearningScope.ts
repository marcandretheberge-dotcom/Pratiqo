import assert from "node:assert/strict";
import { posix } from "node:path";
import ts from "typescript";

// /yo is also a disclosure surface. These reviewed learning-only changes may
// accompany it; this is not permission for arbitrary YoPratiqo/API changes.
export const italianLearningFiles = new Set([
  "components/yo/YoLanguageQuickStart.tsx",
  "components/yo/YoStudentHubContent.tsx",
  "components/yo/italian/ItalianGames.tsx",
  "components/yo/italian/course/CourseAssessmentPlayer.tsx",
  "components/yo/italian/course/CourseCulturePhoto.tsx",
  "components/yo/italian/course/CourseShared.tsx",
  "components/yo/italian/course/ItalianCourseAssessment.tsx",
  "components/yo/italian/course/ItalianCourseDashboard.tsx",
  "components/yo/italian/course/ItalianCourseUnit.tsx",
  "components/yo/italian/course/ItalianStudyJourney.tsx",
  "lib/yo/italian/course/courseAssessments.ts",
  "lib/yo/italian/course/courseAuthoring.ts",
  "lib/yo/italian/course/courseCulture.ts",
  "lib/yo/italian/course/courseData.ts",
  "lib/yo/italian/course/courseTypes.ts",
  "lib/yo/italian/italianModuleTypes.ts",
]);

const sharedImports = new Set([
  "react", "next/link", "next/image", "lucide-react",
  "components/companion/CompanionAvatar", "lib/companion/companionVisuals",
  "lib/utils", "lib/locale-context",
  "lib/yopratiqo/studentCompanionState", "lib/yopratiqo/dominicanRepublicCourseProgress",
  "lib/yopratiqo/fetchAuthenticatedProgressSnapshots", "lib/yopratiqo/progressSnapshotPersistence",
]);

export const journeyLearningFiles = new Set([
  "app/yo/aujourdhui/page.tsx",
  "app/yo/langues/coreen/page.tsx",
  "app/yo/langues/coreen/parcours/page.tsx",
  "app/yo/langues/coreen/parcours/[unitId]/page.tsx",
  "app/yo/langues/espagnol/cours/[cours]/page.tsx",
  "components/yo/PaidSpanishCourses.tsx",
  "components/yo/practice/KoreanCourseStart.tsx",
  "components/yo/practice/TapGame.tsx",
  "components/yo/spanish/spanishTravel.css",
  "lib/yo/config/languages.ts",
  "lib/yo/daily/learningHome.ts",
  "lib/yo/interests/preferences.ts",
  "lib/yo/interests/content.ts",
  "lib/yo/korean/course.ts",
  "lib/yo/types.ts",
  "lib/yo/audio/accentProfiles.ts",
  "lib/yo/practice/tapProgress.ts",
  "lib/yo/scenarios/productionTransfer.ts",
  "lib/yo/shared/content/coreen.json",
  "lib/yo/shared/continuation.ts",
  "lib/yo/shared/course.ts",
  "lib/yo/shared/speechLanguage.ts",
  "lib/yo/study/languages/ko.ts",
  "lib/yo/study/material.ts",
  "lib/yo/studyPlan.ts",
  "lib/yo/travelCinema.ts",
  // Phase 5 presentation and saved-result adapters; the same AST guard applies.
  "components/yo/journey/AdventureProgress.tsx",
  "components/yo/journey/AdventureScenery.tsx",
  "components/yo/journey/adventureStyles.ts",
  "components/yo/YoAudioFeedbackProvider.tsx",
  "components/yo/YoArrivalListeningLesson.tsx",
  "components/yo/german/GermanCourseFinal.tsx",
  "components/yo/german/GermanCourseUnit.tsx",
  "components/yo/italian/course/useItalianCourseProgress.ts",
  "components/yo/japanese/useJapaneseCourseProgress.ts",
  "components/yo/mandarin/useMandarinProgress.ts",
  "lib/yo/adventure.ts",
  "lib/yo/adventureSound.ts",
  // PR429: reviewed lesson UI/content only; assertLearningSurface still checks
  // every listed source and rejects privileged imports, API calls and secrets.
  "app/yo/langues/francais-quebec/module-1/lecon-3/page.tsx",
  "components/yo/SpanishRegionalPractice.tsx",
  "components/yo/YoAudioPlayer.tsx",
  "components/yo/YoLanguageSelector.tsx",
  "components/yo/YoMobileAppStepShell.tsx",
  "components/yo/YoPremiumModuleShell.tsx",
  "components/yo/YoPronunciationButton.tsx",
  "components/yo/YoStepNavigator.tsx",
  "components/yo/companion/DeckYoppoCoach.tsx",
  "components/yo/companion/YoppoLearningCompanion.tsx",
  "components/yo/italian/ItalianModuleAudio.tsx",
  "lib/yo/audio/italianCourseAudio.ts",
  "lib/yo/audio/stopLessonAudio.ts",
  "lib/yo/italian/course/units01to06.ts",
  "lib/yo/spanishRegionalPractice.ts",
  "lib/yo/spanishIntroA1.ts",
  "app/yo/langues/japonais/parcours/[unit]/page.tsx",
  "app/yo/langues/mandarin/parcours/[unit]/page.tsx",
  "app/yo/langues/mandarin/parcours/page.tsx",
  "components/yo/japanese/JapaneseCourseHome.tsx",
  "components/yo/japanese/JapaneseCoursePlayer.tsx",
  "components/yo/journey/CourseJourney.tsx",
  "components/yo/journey/ExplorationJourneyMap.tsx",
  "components/yo/journey/FoundationJourneyAdvance.tsx",
  "components/yo/journey/useExplorationJourney.ts",
  "components/yo/mandarin/MandarinCourseHome.tsx",
  "components/yo/mandarin/MandarinCoursePlayer.tsx",
  "lib/yo/courseJourney.ts",
  "lib/yo/foundationJourney.ts",
  "lib/yo/foundationJourneyCatalogs.ts",
  "lib/yo/learningJourney.ts",
]);

export function assertItalianLearningSurface(file: string, source: string): void {
  assert.ok(italianLearningFiles.has(file), `Not a reviewed Italian learning file: ${file}`);
  assertLearningSurface(file, source);
}

export function assertJourneyLearningSurface(file: string, source: string): void {
  assert.ok(journeyLearningFiles.has(file), `Not a reviewed journey file: ${file}`);
  assertLearningSurface(file, source);
}

function assertLearningSurface(file: string, source: string): void {
  // Only literal imports of the authored study modules can be loaded on demand.
  const checked = file === "lib/yo/study/material.ts"
    ? source.replace(/\bimport\("\.\/languages\/(?:ar|de|en|es|fr|it|ja|ko|pt|zh)"\)/g, "lessonModule")
    : source;
  if (file.endsWith(".json")) JSON.parse(source);
  if (file.endsWith(".css")) assert.doesNotMatch(source, /@import\b|url\(\s*["']?(?:https?:|\/\/)/i);
  assert.doesNotMatch(checked, /["']use server["']|\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|eval)\s*\(|\bimport\s*\(|\brequire\s*\(|SUPABASE_SERVICE_ROLE_KEY|OPENAI_API_KEY|STRIPE_SECRET_KEY|\/api\//, file);
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  for (const statement of ast.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    if (!statement.moduleSpecifier) continue;
    assert.ok(ts.isStringLiteral(statement.moduleSpecifier), `Nonliteral import in ${file}`);
    const specifier = statement.moduleSpecifier.text;
    const resolved = specifier.startsWith(".")
      ? posix.normalize(posix.join(posix.dirname(file), specifier))
      : specifier.replace(/^@\//, "");
    const serverRouteImport = journeyLearningFiles.has(file) && file.startsWith("app/yo/") && ["next", "next/navigation"].includes(resolved);
    const localePathRead = file === "components/yo/YoLanguageSelector.tsx" && resolved === "next/navigation";
    const koreanOutline = file === "app/yo/langues/coreen/page.tsx" && resolved === "app/yo/langues/coreen/parcours/page";
    assert.ok(serverRouteImport || localePathRead || koreanOutline || sharedImports.has(resolved) || resolved.startsWith("components/yo/") || resolved.startsWith("lib/yo/"),
      `Outside learning boundary: ${file} imports ${specifier}`);
    assert.doesNotMatch(resolved, /stripe|supabase|(?:^|\/)(?:auth|payments?|checkout|consent|sharing)(?:\/|$)/i,
      `Privileged dependency in ${file}`);
  }
}
