"""Exercise the Spanish trip home, a destination map, its postcards and a lesson in a real browser."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3485")
capture_dir = os.environ.get("PRODUCT_QA_CAPTURES")
hub = "/yo/langues/espagnol"


def open_course_options(page):
    options = page.locator("details.es-course-options")
    if not options.evaluate("element => element.open"):
        options.locator("summary").first.click()


def capture(page, name):
    if capture_dir:
        page.locator(".es-content img").evaluate_all("images => Promise.all(images.map(img => { img.loading='eager'; return img.decode(); }))")
        page.screenshot(path=str(Path(capture_dir) / (name + ".png")))


with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path=os.environ.get("PRODUCT_QA_EXECUTABLE"))
    for width, height in [(320, 720), (393, 852), (1280, 850)]:
        page = browser.new_page(viewport={"width": width, "height": height}, locale="fr-CA", reduced_motion="reduce")
        page.set_default_timeout(16000)
        page.add_init_script("localStorage.setItem('yo.practice.auto-next.v1', 'off')")
        page.goto(base + "/yo", wait_until="domcontentloaded")
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        page.add_locator_handler(consent, lambda button: button.click())
        expect(page.get_by_role("heading", name="Choisis ta langue")).to_be_visible()
        expect(page.get_by_test_id("yo-paid-courses")).to_have_count(0)
        page.goto(base + "/yo/langues?lang=fr", wait_until="domcontentloaded")
        page.locator('.yo-course-row[href="/yo/langues/espagnol"]').click()
        expect(page).to_have_url(base + hub)
        preview = page.get_by_role("link", name="Semaine 1 gratuite", exact=False)
        expect(preview).to_have_attribute("href", "/voyages/montevideo/index.html?lang=fr")
        title = page.get_by_role("heading", name="Choisis ta destination")
        expect(title).to_be_visible()
        expect(page.get_by_test_id("yo-course-uruguay")).to_contain_text("Aventure rioplatense")
        cards = page.get_by_test_id("yo-paid-courses").get_by_role("link")
        expect(cards).to_have_count(2)
        for theme, ink in [("dark", "rgb(238, 246, 242)"), ("light", "rgb(23, 46, 42)")]:
            page.emulate_media(color_scheme=theme)
            expect(title).to_have_css("color", ink)
            page.evaluate("document.fonts.ready")
            assert title.bounding_box()["y"] - preview.bounding_box()["y"] - preview.bounding_box()["height"] >= 28
            assert cards.first.bounding_box()["height"] == cards.last.bounding_box()["height"]
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            for country in ("uruguay", "republique-dominicaine"):
                expect(page.get_by_test_id("yo-course-" + country)).to_be_in_viewport(ratio=1)
            capture(page, f"spanish-{theme}-{width}")
        expect(page.locator(f'details a[href="{hub}/voyage"]')).to_be_hidden()
        expect(page.locator(".es-primary")).to_have_count(0)
        if consent.is_visible():
            consent.click()
        capture(page, f"catalog-{width}")
        page.get_by_test_id("yo-course-republique-dominicaine").click()
        expect(page).to_have_url(base + hub + "/pays/republique-dominicaine")
        expect(page.get_by_test_id("yo-course-hero-primary-cta").first).to_have_attribute("href", hub + "/pays/republique-dominicaine/intro")
        page.goto(base + hub)
        page.get_by_test_id("yo-course-uruguay").click()
        flight = page.locator('yo-departure[city="montevideo"]')
        expect(flight.locator("video")).to_have_attribute("src", "/companion/travel/departures/montevideo-fr.mp4")
        flight.get_by_role("button", name="Passer", exact=True).click()
        expect(flight.locator("dialog")).to_be_hidden()
        page.goto(base + hub)
        page.get_by_text("Cartes et autres cours d’espagnol", exact=True).click()
        page.get_by_role("link", name="Carte de l’Uruguay Montevideo").click()
        expect(page.locator(".es-postcards a").first).to_be_visible()
        page.locator("#carnet > summary").click()
        expect(page.locator(".es-map-heading .es-kicker")).to_have_text("Aventure rioplatense")
        expect(page.get_by_role("heading", level=1, name="Montevideo", exact=True)).to_be_visible()
        start = page.get_by_role("button", name="Commencer mon voyage")
        expect(start).to_be_in_viewport(ratio=1)
        expect(page.locator(".es-trip-yoppo svg")).to_be_visible()
        expect(page.locator(".es-postcards a").first).to_be_hidden()
        start.click()
        expect(page.locator('[data-uy-arrival="arrival"]')).to_be_visible()
        page.get_by_role("button", name="Quitter le mode concentration").click()
        expect(page.get_by_role("button", name="Reprendre mon voyage")).to_be_visible()
        open_course_options(page)
        page.get_by_role("button", name="Teatro Solís").click()
        expect(page.locator("figcaption strong")).to_have_text("Teatro Solís")
        expect(page.locator(".es-postcards a")).to_have_count(6)
        assert "B1" not in page.locator("main").inner_text()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        capture(page, f"montevideo-{width}")
        page.locator(".es-postcards a").nth(2).click()
        expect(page.get_by_role("dialog", name="Changer les plans")).to_be_visible()
        expect(page.locator("textarea, input[type=text], [contenteditable=true]")).to_have_count(0)
        page.get_by_role("button", name="Podríamos ir al teatro.", exact=True).click()
        page.get_by_role("button", name="Vérifier", exact=True).click()
        page.get_by_role("button", name="Continuer", exact=True).click()
        page.reload()
        expect(page.get_by_text("Phrase en tuiles", exact=True)).to_be_visible()
        capture(page, f"mission-{width}")
        page.get_by_role("button", name="Fermer l’exercice").click()
        page.get_by_role("link", name="Retour à la carte").click()
        open_course_options(page)
        expect(page.locator(".es-postcards a")).to_have_count(6)
        page.get_by_role("link", name="Mon voyage", exact=True).click()
        page.get_by_text("Cartes et autres cours d’espagnol", exact=True).click()
        page.get_by_role("link", name="Carte de la République dominicaine Santo Domingo").click()
        open_course_options(page)
        for index, code in enumerate(("a1", "a2", "b1", "b2", "c1", "c2")):
            expect(page.locator(".es-postcards a").nth(index)).to_have_attribute("href", f"{hub}/cours/republique-dominicaine/{code}")
        expect(page.get_by_role("link", name="Imprévus en voyage", exact=False)).to_have_attribute("href", hub + "/pays/republique-dominicaine/module-5")
        page.locator(".es-postcards a").nth(5).click()
        expect(page.get_by_role("dialog", name="Traduire le ton d’une chronique")).to_be_visible()
        expect(page.locator("textarea, input[type=text]")).to_have_count(0)
        page.goto(base + hub + "/parcours/u01?lang=fr&lesson=esf-u01-l03", wait_until="domcontentloaded")
        expect(page.locator("main").first).to_be_visible()
        print(f"Spanish course flow passed at {width}px", flush=True)
        page.close()
    page = browser.new_page()
    for lang, heading in [("en", "Choose your destination"), ("es", "Elige tu destino")]:
        page.goto(base + hub + "?lang=" + lang)
        expect(page.get_by_role("heading", name=heading)).to_be_visible()
        expect(page.get_by_test_id("yo-course-uruguay")).to_have_attribute("href", hub + "/cours/uruguay?lang=" + lang)
        expect(page.locator(f'details a[href="{hub}/voyage?lang={lang}"]')).to_be_hidden()
    for path in ("/cours/missing", "/cours/uruguay/z9", "/cours/republique-dominicaine/arrivee"):
        response = page.goto(base + hub + path)
        assert response.status == 404 or page.locator('meta[name="robots"][content*="noindex"]').count()
    browser.close()
