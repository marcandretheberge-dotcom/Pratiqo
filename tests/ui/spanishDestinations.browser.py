"""Exercise the Spanish catalog, map, level choice and lesson in a real browser."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3485")
capture_dir = os.environ.get("PRODUCT_QA_CAPTURES")
hub = "/yo/langues/espagnol"


def capture(page, name):
    if capture_dir:
        page.locator(".es-content img").evaluate_all("images => Promise.all(images.map(img => { img.loading='eager'; return img.decode(); }))")
        page.screenshot(path=str(Path(capture_dir) / (name + ".png")))


with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path=os.environ.get("PRODUCT_QA_EXECUTABLE"))
    for width, height in [(320, 720), (393, 852), (1280, 850)]:
        page = browser.new_page(viewport={"width": width, "height": height}, locale="fr-CA", reduced_motion="reduce")
        page.set_default_timeout(16000)
        page.goto(base + "/yo/langues?lang=fr", wait_until="domcontentloaded")
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        if consent.is_visible():
            consent.click()
        page.locator('.yo-course-row[href="/yo/langues/espagnol"]').click()
        expect(page.get_by_role("heading", name="Choisis ton cours")).to_be_visible()
        expect(page.locator(".es-cover")).to_have_count(2)
        if consent.is_visible():
            consent.click()
        capture(page, f"catalog-{width}")
        page.get_by_role("link", name="Uruguay Montevideo").click()
        expect(page.get_by_role("heading", name="Montevideo")).to_be_visible()
        page.get_by_role("button", name="Teatro Solís").click()
        expect(page.locator("figcaption strong")).to_have_text("Teatro Solís")
        page.get_by_role("link", name="B1 · Intermédiaire", exact=True).click()
        expect(page.get_by_role("heading", name="Changer les plans")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        capture(page, f"montevideo-{width}")
        page.get_by_role("link", name="Ouvrir la mission").click()
        answer = page.get_by_label("Ta réponse en espagnol")
        answer.fill("Podemos ir al teatro porque está cerca.")
        page.reload()
        expect(answer).to_have_value("Podemos ir al teatro porque está cerca.")
        capture(page, f"mission-{width}")
        page.get_by_role("button", name="Comparer ma réponse").click()
        expect(page.get_by_role("heading", name="Une réponse possible")).to_be_visible()
        page.get_by_role("button", name="Terminer la mission").click()
        page.get_by_role("link", name="Retour à la carte").click()
        expect(page.locator(".es-levels [aria-current]")).to_have_text("B1")
        page.get_by_role("link", name="Cours d’espagnol", exact=True).click()
        page.get_by_role("link", name="République dominicaine Santo Domingo").click()
        for code in ("A1", "A2", "B1", "B2", "C1", "C2"):
            page.locator(".es-levels a").filter(has_text=code).click()
            expect(page.locator(".es-levels [aria-current]")).to_have_text(code)
            if code == "A2":
                expect(page.get_by_role("link", name="Imprévus en voyage", exact=False)).to_have_attribute("href", hub + "/pays/republique-dominicaine/module-5")
            expect(page.get_by_role("link", name="Ouvrir la mission")).to_have_attribute("href", f"{hub}/cours/republique-dominicaine/{code.lower()}")
        page.get_by_role("link", name="Ouvrir la mission").click()
        expect(page.get_by_role("heading", name="Traduire le ton d’une chronique")).to_be_visible()
        expect(page.locator("textarea")).to_be_empty()
        page.goto(base + hub + "/parcours/u01?lang=fr&lesson=esf-u01-l03", wait_until="domcontentloaded")
        player = page.locator(".es-player")
        expect(player).to_be_visible()
        expect(player.locator(".es-lesson-tools")).not_to_have_attribute("open", "")
        film = page.locator("[data-mission-film]")
        if film.is_visible():
            film.get_by_role("button", name="Passer", exact=True).click()
        capture(page, f"everyday-lesson-{width}")
        player.get_by_label("Étape de la leçon").select_option("1")
        expect(player.get_by_label("Étape de la leçon")).to_have_value("1")
        player.locator("summary").first.click()
        expect(player.locator("#shared-course-lesson:visible, nav button[aria-current=step]:visible").first).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        print(f"Spanish course flow passed at {width}px", flush=True)
        page.close()
    page = browser.new_page()
    for lang, heading in [("en", "Choose your course"), ("es", "Elige tu curso")]:
        page.goto(base + hub + "?lang=" + lang)
        expect(page.get_by_role("heading", name=heading)).to_be_visible()
        expect(page.locator(".es-cover").first).to_have_attribute("href", hub + "/cours/uruguay?lang=" + lang)
    for path in ("/cours/missing", "/cours/uruguay/z9", "/cours/republique-dominicaine/arrivee"):
        response = page.goto(base + hub + path)
        assert response.status == 404 or page.locator('meta[name="robots"][content*="noindex"]').count()
    browser.close()
