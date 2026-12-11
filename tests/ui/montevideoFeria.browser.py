"""Verify both map designs, direct practice and draft isolation in the Montevideo pilot."""
import os
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3485")
hub = "/yo/langues/espagnol"
map_path = hub + "/cours/uruguay"

def open_course_options(page):
    options = page.locator("details.es-course-options")
    if not options.evaluate("element => element.open"):
        options.locator("summary").first.click()

with sync_playwright() as engine:
    browser_type = engine.webkit if os.environ.get("PRODUCT_QA_ENGINE") == "webkit" else engine.chromium
    browser = browser_type.launch(executable_path=os.environ.get("PRODUCT_QA_EXECUTABLE"))
    for width, height in [(320, 720), (393, 852)]:
        page = browser.new_page(viewport={"width": width, "height": height}, locale="fr-CA", has_touch=True, is_mobile=True)
        page.set_default_timeout(30000)
        # This scenario uses manual Continue. Advance past the real trailing-tap guard
        # before the next deliberate input, without depending on the machine's speed.
        page.add_init_script("localStorage.setItem('yo.practice.auto-next.v1', 'off')")
        page.clock.install()
        def advance():
            page.get_by_role("button", name="Continuer", exact=True).click()
            page.clock.fast_forward(301)

        page.goto(base + map_path)
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        page.add_locator_handler(consent, lambda button: button.click())
        open_course_options(page)
        page.get_by_role("link", name="Grammaire · le voseo").click()
        expect(page.locator("textarea, input[type=text], [contenteditable=true]")).to_have_count(0)
        # A first miss gives a hint, not the answer; the learner taps again.
        page.get_by_role("button", name="tienes", exact=True).click()
        expect(page.locator(".yt-hint")).to_contain_text("Pas tout à fait")
        page.reload()
        page.get_by_role("button", name="tenés", exact=True).click()
        expect(page.locator(".yt-feedback")).to_contain_text("Trouvé")
        advance()
        page.reload()
        page.get_by_role("button", name="podés", exact=True).click()
        advance()
        for piece in ["¿Me podés", "guardar", "un kilo?"]:
            page.get_by_role("button", name=piece, exact=True).click()
        page.get_by_role("button", name="Vérifier").click()
        advance()
        expect(page.locator(".yt-top")).to_contain_text("Révision")
        for wrong in ["tienes", "tiene"]:
            page.get_by_role("button", name=wrong, exact=True).click()
        expect(page.get_by_text("La bonne réponse", exact=True)).to_be_visible()
        expect(page.get_by_role("button", name="Continuer", exact=True)).to_have_count(0)
        page.get_by_role("button", name="Réessayer", exact=True).click()
        expect(page.locator(".yt-top")).to_contain_text("Révision")
        page.get_by_role("button", name="tenés", exact=True).click()
        advance()
        expect(page.get_by_role("heading", name="Partie terminée")).to_be_visible()
        expect(page.locator(".yt-summary")).to_contain_text("2 / 3 du premier coup · 1 avec un indice")
        page.get_by_role("link", name="Retour à la carte").click()
        open_course_options(page)
        expect(page.locator(".es-postcards a")).to_have_count(6)
        page.get_by_role("link", name="Vocabulaire du marché").click()
        for term in ["el cajón", "el puesto", "las peras maduras", "el vuelto", "el vuelto"]:
            page.get_by_role("button", name=term, exact=True).click()
            advance()
        expect(page.locator(".yo-tap-complete dt")).to_have_count(4)
        page.reload()
        expect(page.locator(".yo-tap-complete dt")).to_have_count(4)
        page.get_by_role("button", name="Rejouer").click()
        expect(page.get_by_text("la caisse de fruits", exact=True)).to_be_visible()
        page.get_by_role("link", name="Retour à la carte").click()
        open_course_options(page)
        page.get_by_role("link", name="Expressions de voyage").click()
        expect(page.locator("blockquote")).to_contain_text("lector de tarjetas")
        expect(page.locator("textarea, input[type=text]")).to_have_count(0)

        for variant in ("carte-postale", "fenetre"):
            page.goto(base + map_path + "?vue=" + variant + "&lang=en")
            expect(page.locator("[data-map-design]")).to_have_attribute("data-map-design", variant)
            open_course_options(page)
            page.get_by_role("button", name="Teatro Solís").click()
            expect(page.locator("figcaption strong")).to_have_text("Teatro Solís")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_text("Montevideo audio notebook", exact=True).click()
            clip = page.locator("a[download]").first
            with page.expect_download() as download:
                clip.click()
            assert download.value.suggested_filename.endswith(".mp3")
            with open(download.value.path(), "rb") as audio:
                header = audio.read(3)
                assert header == b"ID3" or (header[0] == 0xFF and header[1] & 0xE0 == 0xE0)
            page.locator(".es-postcards a").nth(2).click()
            expect(page.get_by_role("heading", name="Change your plans")).to_be_visible()
            expect(page.locator("textarea")).to_have_count(0)

        page.goto(base + map_path + "/feria/grammaire?lang=es")
        expect(page.get_by_role("heading", name="Gramática · el voseo")).to_be_visible()
        expect(page.get_by_role("heading", name="Juego completado")).to_be_visible()
        response = page.goto(base + hub + "/cours/republique-dominicaine/feria/grammaire")
        assert response.status == 404 or page.locator('meta[name="robots"][content*="noindex"]').count()
        print(f"{browser_type.name} Montevideo pilot passed at {width} × {height}", flush=True)
        page.close()
    browser.close()
