import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import SpanishCourses from "@/app/yo/langues/espagnol/page";
import KoreanCourse from "@/app/yo/langues/coreen/page";
import StudyPage from "@/app/yo/pratique/[language]/[focus]/page";
import { YoLanguageQuickStart } from "@/components/yo/YoLanguageQuickStart";
import { StudyLinks } from "@/components/yo/study/StudyLinks";
import { learningLanguageId, learningLanguages } from "@/lib/yo/config/languages";
import { buildYoLocaleHref, t } from "@/lib/yo/localize";
import { getYoPublicLanguages } from "@/lib/yo/publicCatalog";
import { sceneTitles, studyFocuses, studyHref, studyScenes, studyTracks } from "@/lib/yo/study/navigation";

const { JSDOM } = createRequire(import.meta.url)("jsdom");
const doc = (html: string): Document => new JSDOM(html).window.document;
for (const locale of ["fr", "en", "es"] as const) {
  test(`Every public language can skip setup and enter all four tracks in ${locale}`, async () => {
    const home = doc(renderToStaticMarkup(<YoLanguageQuickStart locale={locale}/>));
    for (const course of getYoPublicLanguages()) {
      const language = learningLanguageId(course.inLanguage);
      assert.ok(language);
      let entry = home;
      if (language === "es" || language === "ko") {
        assert.ok(home.querySelector(`a[href="${buildYoLocaleHref(course.landingRoute, locale)}"]`));
        const courseHome = language === "es" ? SpanishCourses : KoreanCourse;
        entry = doc(renderToStaticMarkup(await courseHome({ searchParams: Promise.resolve({ lang: locale }) })));
      }
      assert.ok(entry.querySelector(`a[href="${studyHref(language, "intermediate", locale)}"]`));
      const links = doc(renderToStaticMarkup(<StudyLinks language={course.inLanguage} locale={locale}/>));
      for (const focus of studyFocuses) {
        const href = studyHref(language, focus, locale);
        assert.ok(links.querySelector(`a[href="${href}"]`));
        for (const scene of studyScenes) {
          const page = await StudyPage({ params: Promise.resolve({ language, focus }), searchParams: Promise.resolve({ lang: locale, scene }) });
          const html = renderToStaticMarkup(page);
          assert.ok(html.includes(t(studyTracks[focus], locale)));
          assert.ok(html.includes(t(sceneTitles[scene], locale)));
          assert.doesNotMatch(html, /<textarea|contenteditable="true"|<input[^>]+type="text"/);
          assert.match(html, /class="yt-options"/);
          assert.match(html, /<dialog[^>]+class="yt-focus-dialog"/);
          assert.match(html, /<button[^>]*lang=/);
          assert.ok(html.includes(`lang="${learningLanguages[language].speechLocale}"`));
          assert.ok(html.includes(studyHref(language, "travel", locale, scene).replaceAll("&", "&amp;")));
        }
      }
    }
  });
}
test("Unknown topics, languages and ambiguous situations do not silently open an unrelated lesson", async () => {
  for (const [language, focus, scene] of [["xx", "travel", "bag"], ["it", "other", "bag"], ["it", "grammar", "bad"]]) {
    await assert.rejects(StudyPage({ params: Promise.resolve({ language, focus }), searchParams: Promise.resolve({ scene }) }), /404/);
  }
});
