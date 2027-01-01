"""Blank-profile opening through recommendation, in all eight target languages.

These checks cover the first learner choices and Yoppo interaction. They do not
seed completion, certify course depth or substitute for a physical iPhone test.
"""
import base64
import json
import os
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("YO_JOURNAL_URL", "http://127.0.0.1:3246").rstrip("/")
out = Path(os.environ.get("YO_JOURNAL_QA_DIR", "/tmp/yoppo-journal-qa"))
out.mkdir(parents=True, exist_ok=True)
evidence = []


def dismiss_notices(page):
    banner = page.get_by_test_id("cookie-consent-banner")
    if banner.is_visible():
        banner.get_by_role("button", name=re.compile("Nécessaires|Necessary only|Solo necesarias", re.I)).click()
    later = page.get_by_role("button", name=re.compile("^(Pas maintenant|Not now|Ahora no)$"))
    if later.count() and later.first.is_visible():
        later.first.click()


def check_visible_character(page, figure):
    # Inspect what the browser painted, still or moving. A decoded picture alone cannot catch a missing head.
    # The regions are in the approved drawing's own space; the page shows the square of tools/yoppo-live/welcome.mjs.
    screenshot = base64.b64encode(figure.screenshot(scale="css")).decode()
    coverage = page.evaluate("""async encoded => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + encoded;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const scale = image.height/1005, left = (image.width - image.height)/2;
      const teal = (r,g,b) => g-r > 45 && b-r > 20 && g>b;
      const cream = (r,g,b) => r>205 && r-g>7 && r-b>14;
      return Object.fromEntries([
        ['quills',560,150,240,110,teal], ['face',490,628,200,44,cream],
        ['belly',470,860,200,100,cream]
      ].map(([name,x,y,w,h,test]) => {
        const {data} = ctx.getImageData(Math.round(left+(x-88)*scale), Math.round(y*scale),
                                        Math.round(w*scale), Math.round(h*scale));
        let matched = 0;
        for (let i=0; i<data.length; i+=4) if (test(data[i],data[i+1],data[i+2])) matched++;
        return [name, matched/(data.length/4)];
      }));
    }""", screenshot)
    assert all(value > .4 for value in coverage.values()), coverage


# Each gesture is short. Note them all, so a slow machine cannot miss one.
WATCH = """window.moods = [];
new MutationObserver(all => all.forEach(m => window.moods.push(m.target.dataset.mood)))
  .observe(document, { subtree: true, attributes: true, attributeFilter: ['data-mood'] });"""


def reacts(page, mood):
    page.wait_for_function("mood => window.moods.includes(mood)", arg=mood, timeout=15000)
    page.evaluate("window.moods.length = 0")


def moves(page, figure):
    before = figure.screenshot()
    page.wait_for_timeout(400)
    return figure.screenshot() != before


def check_journal(browser, engine, path, goal, zero, travel, width, height, reduced=False, language="it"):
    context = browser.new_context(
        viewport={"width": width, "height": height}, locale="fr-CA",
        is_mobile=width < 600, has_touch=width < 600, device_scale_factor=2 if width < 600 else 1,
        reduced_motion="reduce" if reduced else "no-preference",
    )
    page = context.new_page()
    page.add_init_script(WATCH)
    try:
        page.goto(base + path, wait_until="domcontentloaded", timeout=90000)
        first = page.get_by_role("button", name=zero, exact=True)
        expect(first).to_be_visible(timeout=30000)
        dismiss_notices(page)
        if language != "it":
            expect(page.locator("[data-shared-welcome]")).to_have_attribute("data-shared-welcome", language)
        figure = page.locator("[data-journal-figure]")
        figure.locator("img").evaluate("image => image.decode()")
        box = figure.bounding_box()
        assert box and box["height"] >= 135 and 0 <= box["y"] < height - box["height"], box
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        pause = page.get_by_role("button", name="Mettre Yoppo en pause")
        if reduced:
            expect(figure.locator("canvas")).to_have_count(0)
            expect(pause).to_be_hidden()
        else:
            expect(figure).to_have_attribute("data-live", "true", timeout=20000)
            reacts(page, "greeting")
            assert moves(page, figure)
            pause.click()
            resume = page.get_by_role("button", name="Relancer l’animation de Yoppo")
            expect(resume).to_be_visible()
            page.wait_for_timeout(120)
            assert not moves(page, figure)
            resume.click()
            assert moves(page, figure)
        check_visible_character(page, figure)
        page.screenshot(path=str(out / f"{engine}-{path.split('/')[3]}-{width}-welcome.png"))
        first.click()
        expect(page.get_by_role("heading", name=goal)).to_be_focused()
        expect(page.locator(".yj-receipt")).to_have_text(zero)
        if not reduced:
            reacts(page, "encourage")
        check_visible_character(page, figure)
        page.screenshot(path=str(out / f"{engine}-{path.split('/')[3]}-{width}-writing.png"))
        page.get_by_role("button", name=travel, exact=True).click()
        expect(page.locator(".yj-receipt")).to_have_text(travel)
        page.get_by_role("button", name="Arts", exact=True).click()
        expect(page.get_by_role("button", name="Arts", exact=True)).to_have_attribute("aria-pressed", "true")
        page.get_by_role("button", name="Continuer", exact=True).click()
        page.locator("label").filter(has=page.get_by_role("radio", name=re.compile(r"^30 min\b"))).click()
        assert "30" in page.locator(".yj-receipt").inner_text()
        page.get_by_role("button", name="Retour", exact=True).click()
        expect(page.locator(".yj-receipt")).to_have_count(0)
        # Complete the actual choices from this fresh browser context. A profile
        # fixture must not hide a broken route, language label or recommendation.
        page.get_by_role("button", name="Continuer", exact=True).click()
        expect(page.get_by_role("radio", name=re.compile(r"^30 min\b"))).to_be_checked()
        page.get_by_role("button", name="Continuer", exact=True).click()
        recommendation = page.locator("[data-onboarding-recommendation], [data-shared-recommendation]")
        expect(recommendation).to_be_visible()
        expect(recommendation.get_by_role("button", name="Commencer ici", exact=True)).to_be_enabled()
        assert "30 min" in recommendation.inner_text()
        if not reduced:
            reacts(page, "joy")
            if language == "pt-BR":
                reacts(page, "idle")  # He settles by himself.
                check_visible_character(page, figure)

        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.screenshot(path=str(out / f"{engine}-{path.split('/')[3]}-{width}-recommendation.png"))
        evidence.append({"engine": engine, "language": language, "path": path,
                         "width": width, "height": height, "reducedMotion": reduced,
                         "entry": "fresh browser context; no learner fixture",
                         "result": "animated guide, choices, focus, back, retained pace choice and recommendation passed"})
    except Exception:
        page.screenshot(path=str(out / f"{engine}-{width}-failure.png"))
        print(page.locator("body").inner_text()[:1500], flush=True)
        raise
    finally:
        context.close()


def check_media_failure(browser, missing):
    context = browser.new_context(viewport={"width": 393, "height": 690}, is_mobile=True, has_touch=True)
    try:
        page = context.new_page()
        page.route("**/voyages/yoppo-live.js" if missing == "engine" else "**/postcards/yoppo-live.webp",
                   lambda route: route.abort())
        page.goto(base + "/yo/langues/portugais-bresil/demarrer?lang=fr")
        dismiss_notices(page)
        page.get_by_role("button", name="Je pars de zéro", exact=True).click()
        figure = page.locator("[data-journal-figure]")
        expect(page.locator(".yj-receipt")).to_have_text("Je pars de zéro")
        expect(figure).not_to_have_attribute("data-live", "true")
        expect(page.get_by_role("button", name="Mettre Yoppo en pause")).to_have_count(0)
        check_visible_character(page, figure)
        expect(page.get_by_role("button", name="Voyager", exact=True)).to_be_enabled()
    finally:
        context.close()


def check_quiz_gesture(browser):
    """A thumb up after a wrong answer would say it was right. In the quiz he only thinks along."""
    context = browser.new_context(viewport={"width": 393, "height": 844}, is_mobile=True, has_touch=True)
    try:
        page = context.new_page()
        page.add_init_script(WATCH)
        page.goto(base + "/yo/langues/portugais-bresil/demarrer?lang=fr")
        dismiss_notices(page)
        for name in ("Je connais quelques mots", "Voyager", "Continuer"):
            page.get_by_role("button", name=name, exact=True).click()
        page.locator("label").filter(has=page.get_by_role("radio", name=re.compile(r"^30 min\b"))).click()
        page.get_by_role("button", name="Continuer", exact=True).click()
        page.get_by_role("button", name="Trouver mon point de départ", exact=True).click()
        figure = page.locator("[data-journal-figure]")
        expect(figure).to_have_attribute("data-live", "true", timeout=20000)
        expect(figure.locator("canvas")).to_have_attribute("data-mood", "thinking", timeout=15000)
        page.evaluate("window.moods.length = 0")
        page.get_by_role("button", name="Obrigada!", exact=True).click()
        page.get_by_role("button", name="Continuer", exact=True).click()
        expect(page.locator(".yj-receipt")).to_have_text("Question 1")
        page.wait_for_timeout(600)
        assert page.evaluate("window.moods") == []  # Right or wrong, he keeps thinking.
        check_visible_character(page, figure)
        page.screenshot(path=str(out / "quiz-thinking.png"))
    finally:
        context.close()


def record_opening(browser):
    size = {"width": 390, "height": 690}
    context = browser.new_context(viewport=size, is_mobile=True, has_touch=True, locale="fr-CA",
                                  record_video_dir=str(out / "capture"), record_video_size=size)
    page = context.new_page()
    page.goto(base + "/yo/langues/italien/parcours?lang=fr&vue=classique", wait_until="domcontentloaded")
    zero = page.get_by_role("button", name="Je pars de zéro", exact=True)
    expect(zero).to_be_visible()
    page.locator("[data-journal-figure] img").evaluate("image => image.decode()")
    dismiss_notices(page)
    page.wait_for_timeout(1600)
    zero.tap()
    page.wait_for_timeout(1700)
    page.get_by_role("button", name="Voyager", exact=True).tap()
    page.get_by_role("button", name="Arts", exact=True).tap()
    page.get_by_role("button", name="Continuer", exact=True).tap()
    page.wait_for_timeout(1600)
    page.locator("label").filter(has=page.get_by_role("radio", name=re.compile(r"^30 min\b"))).click()
    page.wait_for_timeout(1600)
    video = page.video
    context.close()
    Path(video.path()).replace(out / "Yoppo-premiers-choix.webm")


# Test machines have no graphics card.
webgl = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
with sync_playwright() as playwright:
    for engine in os.environ.get("YO_JOURNAL_BROWSERS", "chromium,webkit").split(","):
        executable = os.environ.get("YO_CHROMIUM") if engine == "chromium" else None
        browser = getattr(playwright, engine).launch(executable_path=executable, args=webgl if engine == "chromium" else [])
        try:
            question = "Qu’est-ce qui te donne envie d’apprendre ?"
            italian = "/yo/langues/italien/parcours?lang=fr&vue=classique"
            for width, height in [(393, 690), (320, 568), (1024, 768)]:
                check_journal(browser, engine, italian, question, "Je pars de zéro", "Voyager", width, height, reduced=width == 320)
            for language, slug in [("en", "anglais"), ("fr-CA", "francais-quebec"),
                                   ("es", "espagnol"), ("de", "allemand"),
                                   ("pt-BR", "portugais-bresil"), ("ja", "japonais"),
                                   ("zh-Hans", "mandarin")]:
                for width, height in [(393, 690), (320, 568)]:
                    check_journal(browser, engine, f"/yo/langues/{slug}/demarrer?lang=fr",
                                  question, "Je pars de zéro", "Voyager", width, height,
                                  reduced=width == 320, language=language)
            for missing in ("engine", "drawings"):
                check_media_failure(browser, missing)
            check_quiz_gesture(browser)
            if engine == "chromium" and os.environ.get("YO_JOURNAL_VIDEO"):
                record_opening(browser)
            (out / f"{engine}-eight-language-opening.json").write_text(json.dumps(
                [row for row in evidence if row["engine"] == engine], ensure_ascii=False, indent=2))
            print(f"PASS {engine}: eight blank-profile language entries, reactions, pause, reduced motion, back, pace and recommendation", flush=True)
        finally:
            browser.close()
