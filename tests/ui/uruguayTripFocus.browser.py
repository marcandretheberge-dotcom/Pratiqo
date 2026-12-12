"""Verify travel, grading, modal layout and the stamp through the real learner UI."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3485")
with sync_playwright() as p:
    engine = getattr(p, os.environ.get("PRODUCT_QA_ENGINE", "chromium"))
    browser = engine.launch(executable_path=os.environ.get("PRODUCT_QA_EXECUTABLE"))
    for width, height in [(320, 568), (393, 710), (1280, 800)]:
        page = browser.new_page(viewport={"width": width, "height": height}, has_touch=width < 768,
                                is_mobile=width < 768, locale="fr-CA", reduced_motion="reduce")
        page.clock.install()
        page.add_init_script("localStorage.setItem('yo.practice.auto-next.v1', 'off')")
        page.goto(base + "/yo/langues/espagnol/voyage")
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        page.add_locator_handler(consent, lambda button: button.click())
        page.get_by_role("button", name="Voyager vers Palacio Salvo").click()
        page.get_by_role("button", name="Commencer l’exercice").click()
        dialog = page.get_by_role("dialog", name="Rendez-vous au Palacio Salvo")
        check = dialog.get_by_role("button", name="Vérifier", exact=True)
        next_btn = dialog.get_by_role("button", name="Continuer", exact=True)
        def advance():
            next_btn.click()
            page.clock.fast_forward(350)
        def select(word):
            dialog.get_by_role("button", name=word, exact=True).click()

        expect(check).to_have_count(0)
        # A native modal keeps the stop sheet mounted for resume, but it cannot be hit.
        assert dialog.evaluate("""d => d.matches(':modal') && [0.05,0.5,0.98].every(y =>
            d.contains(document.elementFromPoint(innerWidth/2, innerHeight*y)))""")
        expect(dialog.get_by_role("button", name="Voyager vers Mercado del Puerto")).to_have_count(0)
        expect(dialog.locator(".yt-pass")).to_have_text("4")
        for reply in ("De mañana.", "De Canadá.", "Vivo en Montevideo.", "La puerta.", "Sí, mañana puedo.", "La velocidad al hablar."):
            select(reply)
            advance()
        expect(page.locator(".es-stamp")).to_have_count(0)
        first = "Frente al Palacio Salvo, a las cinco."
        select("En el Mercado del Puerto, a las cinco.")
        expect(dialog.locator(".yt-commands")).to_have_attribute("data-feedback", "wrong")
        page.reload()
        select(first)
        expect(dialog.locator(".yt-feedback")).to_contain_text("Trouvé")
        page.clock.fast_forward(2000)
        expect(next_btn).to_be_visible()
        advance()
        dialog.get_by_role("button", name="Fermer l’exercice").click()
        expect(page.get_by_role("heading", name="Rendez-vous au Palacio Salvo")).to_be_visible()
        page.get_by_role("button", name="Reprendre l’exercice").click()
        select("Llego en cinco minutos.")
        advance()
        for piece in ("en la puerta", "Te espero", "del Palacio Salvo."):
            select(piece)
        expect(dialog.locator(".yt-hint")).to_be_visible()
        for piece in ("Te espero", "en la puerta", "del Palacio Salvo."):
            select(piece)
        advance()
        for term in ("la plaza", "la estatua", "la puerta"):
            if term == "la estatua":
                expect(dialog.get_by_role("heading", name="la statue")).to_be_visible()
                expect(check).to_have_count(0)
                assert dialog.locator("kbd").first.is_visible() == (width >= 768)
                assert dialog.locator(".yt-focus-top").bounding_box()["height"] <= 56
                for opt in dialog.locator(".yt-options button").all():
                    assert opt.bounding_box()["height"] >= 56
                    expect(opt).to_be_in_viewport(ratio=1)
                if os.environ.get("PRODUCT_QA_CAPTURES"):
                    page.screenshot(path=str(Path(os.environ["PRODUCT_QA_CAPTURES"]) / f"palacio-{engine.name}-{width}.png"))
            select(term)
            if term == "la puerta":
                expect(dialog.locator("[data-pronunciation-state]")).to_be_visible()
            advance()
        expect(dialog.locator(".yt-focus-top")).to_contain_text("Révision")
        expect(page.locator(".es-stamp")).to_have_count(0)
        select(first)
        advance()
        select("Te espero")
        select("en la puerta")
        select("del Palacio Salvo.")
        advance()
        expect(page.locator(".es-stamp")).to_contain_text("Yoppo a tamponné Palacio Salvo")
        expect(page.get_by_role("button", name="Voyager vers Mercado del Puerto")).to_be_enabled()
        page.get_by_role("button", name="Voyager vers Mercado del Puerto").click()
        page.get_by_role("button", name="Commencer l’exercice").click()
        mercado = page.get_by_role("dialog", name="Déjeuner au Mercado del Puerto")
        expect(mercado.get_by_text("¿Sentís el olor del fuego?", exact=False).first).to_be_visible()
        mercado.get_by_role("button", name="La parrilla.", exact=True).click()
        mercado.get_by_role("button", name="Continuer", exact=True).click()
        expect(mercado.get_by_role("button", name="Un chivito, por favor.", exact=True)).to_be_visible()
        page.close()
        print(f"{engine.name}: {width}x{height} selection, resume, viewport, review and stamp passed", flush=True)
    # Same exercise controls on direct entry, with distinct authored content and UI languages.
    for language, ui, word, verify, onward in [
        ("ja", "en", "乗り換え", "Check", "Continue"),
        ("pt", "es", "a conexão", "Comprobar", "Continuar"),
        ("ko", "fr", "환승", "Vérifier", "Continuer"),
    ]:
        page = browser.new_page(viewport={"width": 393, "height": 710}, is_mobile=True, has_touch=True)
        page.goto(f"{base}/yo/pratique/{language}/vocabulary?lang={ui}")
        dialog = page.get_by_role("dialog")
        dialog.get_by_role("button", name=word, exact=True).click()
        dialog.get_by_role("button", name=verify, exact=True).click()
        expect(dialog.locator(".yt-commands")).to_have_attribute("data-feedback", "correct")
        expect(dialog.get_by_role("button", name=onward, exact=True)).to_be_in_viewport(ratio=1)
        expect(dialog.locator(".yt-pass")).to_have_count(0)
        page.keyboard.press("Escape")
        expect(dialog).to_have_count(0)
        page.close()
        print(f"{engine.name}: {language}/{ui} focus, grading and exit passed", flush=True)
    browser.close()
