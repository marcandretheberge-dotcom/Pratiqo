"""Exercise the Spanish catalog, map, level choice and lesson in a real browser."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3485")
capture_dir = os.environ.get("PRODUCT_QA_CAPTURES")
hub = "/yo/langues/espagnol"


def open_course_options(page):
    options = page.locator("details.es-course-options")
    if not options.evaluate("element => element.open"):
        options.locator(":scope > summary").click()


def capture(page, name):
    if capture_dir:
        page.locator(".es-content img").evaluate_all("images => Promise.all(images.map(img => { img.loading='eager'; return img.decode(); }))")
        page.screenshot(path=str(Path(capture_dir) / (name + ".png")))


with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path=os.environ.get("PRODUCT_QA_EXECUTABLE"))
    for width, height in [(320, 720), (393, 852), (1280, 850)]:
        page = browser.new_page(viewport={"width": width, "height": height}, locale="fr-CA", reduced_motion="reduce")
        page.set_default_timeout(16000)
        page.goto(base + "/yo", wait_until="domcontentloaded")
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        page.add_locator_handler(consent, lambda button: button.click())
        for entry in ("/yo", hub):
            page.goto(base + entry, wait_until="domcontentloaded")
            for country in ("uruguay", "republique-dominicaine"):
                card = page.get_by_test_id("yo-course-" + country)
                expect(card).to_be_in_viewport(ratio=1)
            expect(page.get_by_test_id("yo-paid-courses").get_by_role("link")).to_have_count(2)
        capture(page, f"catalog-{width}")
        page.get_by_test_id("yo-course-republique-dominicaine").click()
        expect(page).to_have_url(base + hub + "/pays/republique-dominicaine")
        expect(page.get_by_test_id("yo-course-hero-primary-cta").first).to_have_attribute("href", hub + "/pays/republique-dominicaine/intro")
        page.goto(base + hub)
        page.get_by_test_id("yo-course-uruguay").click()
        expect(page.get_by_role("heading", name="Montevideo")).to_be_visible()
        start = page.get_by_role("link", name="Commencer maintenant")
        expect(start).to_be_in_viewport(ratio=1)
        expect(page.get_by_role("main").get_by_role("link")).to_have_count(1)
        expect(page.get_by_role("main").get_by_role("button", name="Teatro Solís")).to_have_count(0)
        start.click()
        expect(page.get_by_text("Buen día, ¿qué te sirvo?", exact=True)).to_be_visible()
        page.get_by_role("button", name="Una empanada, por favor.", exact=True).click()
        expect(page.get_by_role("button", name="Continuer", exact=True)).to_be_enabled()
        page.get_by_role("link", name="Retour à la carte").click()
        open_course_options(page)
        page.get_by_role("button", name="Teatro Solís").click()
        expect(page.locator("figcaption strong")).to_have_text("Teatro Solís")
        page.get_by_role("link", name="B1 · Intermédiaire", exact=True).click()
        expect(page.locator(".es-next-lesson")).to_have_text("B1 · Changer les plans")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        capture(page, f"montevideo-{width}")
        page.get_by_role("link", name="Commencer maintenant").click()
        expect(page.locator("textarea, input[type=text], [contenteditable=true]")).to_have_count(0)
        page.get_by_role("button", name="Podríamos ir al teatro.", exact=True).click()
        page.get_by_role("button", name="Continuer", exact=True).click()
        page.reload()
        expect(page.get_by_text("Phrase en tuiles", exact=True)).to_be_visible()
        capture(page, f"mission-{width}")
        page.get_by_role("link", name="Retour à la carte").click()
        open_course_options(page)
        expect(page.locator(".es-levels [aria-current]")).to_have_text("B1")
        page.get_by_role("link", name="Cours d’espagnol", exact=True).click()
        page.get_by_text("Cartes et autres cours d'espagnol", exact=True).click()
        page.get_by_role("link", name="Carte de la République dominicaine Santo Domingo").click()
        for code in ("A1", "A2", "B1", "B2", "C1", "C2"):
            open_course_options(page)
            page.locator(".es-levels a").filter(has_text=code).click()
            expect(page.locator(".es-levels [aria-current]")).to_have_text(code)
            if code == "A2":
                open_course_options(page)
                expect(page.get_by_role("link", name="Imprévus en voyage", exact=False)).to_have_attribute("href", hub + "/pays/republique-dominicaine/module-5")
            expect(page.get_by_role("link", name="Commencer maintenant")).to_have_attribute("href", f"{hub}/cours/republique-dominicaine/{code.lower()}")
        page.get_by_role("link", name="Commencer maintenant").click()
        expect(page.get_by_role("heading", name="Traduire le ton d’une chronique")).to_be_visible()
        expect(page.locator("textarea, input[type=text]")).to_have_count(0)
        page.goto(base + hub + "/parcours/u01?lang=fr&lesson=esf-u01-l03", wait_until="domcontentloaded")
        expect(page.locator("main").first).to_be_visible()
        print(f"Spanish course flow passed at {width}px", flush=True)
        page.close()
    page = browser.new_page()
    for lang, heading in [("en", "Premium Spanish courses"), ("es", "Cursos de español prémium")]:
        page.goto(base + hub + "?lang=" + lang)
        expect(page.get_by_role("heading", name=heading)).to_be_visible()
        expect(page.get_by_test_id("yo-course-uruguay")).to_have_attribute("href", hub + "/cours/uruguay?lang=" + lang)
    for path in ("/cours/missing", "/cours/uruguay/z9", "/cours/republique-dominicaine/arrivee"):
        response = page.goto(base + hub + path)
        assert response.status == 404 or page.locator('meta[name="robots"][content*="noindex"]').count()
    browser.close()
