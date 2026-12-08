"""Verify both map designs, direct practice and draft isolation in the Montevideo pilot."""
import os
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3485")
hub = "/yo/langues/espagnol"
map_path = hub + "/cours/uruguay"
with sync_playwright() as engine:
    browser_type = engine.webkit if os.environ.get("PRODUCT_QA_ENGINE") == "webkit" else engine.chromium
    browser = browser_type.launch(executable_path=os.environ.get("PRODUCT_QA_EXECUTABLE"))
    for width, height in [(320, 720), (393, 852)]:
        page = browser.new_page(viewport={"width": width, "height": height}, locale="fr-CA", has_touch=True, is_mobile=True)
        page.set_default_timeout(30000)
        page.goto(base + "/yo/langues?lang=fr")
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        page.add_locator_handler(consent, lambda button: button.click())
        page.locator('.yo-course-row[href="/yo/langues/espagnol"]').click()
        page.get_by_role("link", name="Uruguay Montevideo").click()
        page.get_by_role("link", name="Grammaire · le voseo").click()
        expect(page.locator("blockquote")).to_contain_text("querés")
        answer = page.get_by_label("Ta réponse en espagnol")
        answer.fill("¿Me podés guardar un kilo?")
        page.reload()
        expect(answer).to_have_value("¿Me podés guardar un kilo?")
        page.get_by_role("button", name="Comparer ma réponse", exact=True).click()
        expect(page.locator(".es-review")).to_contain_text("tenés")
        page.get_by_role("button", name="Terminer la mission").click()
        page.get_by_role("link", name="Retour à la carte").click()
        expect(page.locator(".es-levels [aria-current]")).to_have_text("B1")
        page.get_by_role("link", name="Expressions de voyage").click()
        expect(page.locator("textarea")).to_be_empty()
        page.get_by_role("button", name="J’ai répondu à voix haute · comparer").click()
        page.reload()
        expect(page.locator(".es-review")).to_contain_text("Réponse donnée à voix haute")
        page.get_by_role("button", name="Terminer la mission").click()
        page.get_by_role("link", name="Retour à la carte").click()
        page.get_by_role("link", name="Vocabulaire du marché").click()
        expect(page.locator("blockquote")).to_contain_text("peras")

        for variant in ("carte-postale", "fenetre"):
            page.goto(base + map_path + "?vue=" + variant + "&lang=en")
            page.get_by_role("link", name="B2 · Upper intermediate", exact=True).click()
            expect(page.locator("[data-map-design]")).to_have_attribute("data-map-design", variant)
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
            page.get_by_text("Find my level", exact=True).click()
            page.get_by_role("link", name="B1 · Change your plans", exact=True).click()
            expect(page.get_by_role("heading", name="Change your plans")).to_be_visible()
            expect(page.locator("textarea")).to_be_empty()

        page.goto(base + map_path + "/feria/grammaire?lang=es")
        expect(page.get_by_role("heading", name="Gramática · el voseo")).to_be_visible()
        expect(page.get_by_role("heading", name="Misión terminada")).to_be_visible()
        response = page.goto(base + hub + "/cours/republique-dominicaine/feria/grammaire")
        assert response.status == 404 or page.locator('meta[name="robots"][content*="noindex"]').count()
        print(f"{browser_type.name} Montevideo pilot passed at {width} × {height}", flush=True)
        page.close()
    browser.close()
