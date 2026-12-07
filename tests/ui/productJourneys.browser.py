"""Check public task priority and disclosure navigation on the real routes."""
import os
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3482")
with sync_playwright() as playwright:
    engine = getattr(playwright, os.getenv("PRODUCT_QA_BROWSER", "chromium"))
    browser = engine.launch(executable_path=os.getenv("PRODUCT_QA_EXECUTABLE"))
    for width, height in [(320, 568), (393, 852), (1440, 900)]:
        page = browser.new_page(viewport={"width": width, "height": height}, has_touch=True, locale="fr-CA")
        page.context.add_cookies([{"name": "pratiqo-locale", "value": "fr", "url": base}])
        page.add_init_script("localStorage.setItem('pratiqo-locale', 'fr')")
        page.set_default_timeout(15000)
        page.goto(base + "/yo/langues/italien?lang=fr")
        main = page.locator("main#main-content")
        start = main.locator(".yo-course-primary")
        expect(start).to_have_count(1)
        assert urlsplit(start.get_attribute("href")).path == "/yo/langues/italien/parcours"
        expect(start).to_be_in_viewport()
        about = main.get_by_text("À propos du cours", exact=True)
        teachers = main.locator('a[href*="trouver-un-prof"]')
        expect(teachers).to_have_count(1)
        expect(teachers).to_be_hidden()
        menu = page.locator("header button[popovertarget]:visible")
        expect(menu).to_have_count(1)
        menu.click()
        nav = page.locator("nav:popover-open")
        expect(nav.locator('a[href*="/yo/classement"]')).to_be_visible()
        rect = nav.bounding_box()
        assert rect and rect["x"] >= 0 and rect["x"] + rect["width"] <= width + 1
        page.keyboard.press("Escape")
        expect(menu).to_be_focused()
        about.click()
        expect(teachers).to_be_visible()
        main.get_by_text("Pratiquer par objectif", exact=True).click()
        assert main.locator('a[href^="/yo/pratique/it/"]').count() == 4
        page.evaluate("localStorage.setItem('yo.study.last.it.v1','grammar/hotel')")
        page.reload()
        expect(start).to_contain_text("Reprendre ma pratique")
        assert urlsplit(start.get_attribute("href")).path == "/yo/pratique/it/grammar"

        page.goto(base + "/yo/langues/espagnol")
        primary = page.locator("a.yo-course-primary:visible")
        expect(primary).to_have_count(1)
        expect(primary).to_be_in_viewport()
        assert urlsplit(primary.get_attribute("href")).path.endswith("/pays/republique-dominicaine")
        alternatives = page.locator("summary:visible, button:visible").filter(has_text="Autres parcours")
        if width < 1024:
            consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
            if consent.is_visible():
                consent.click()
        alternatives.click()
        expect(page.locator('a[href="/yo/langues/espagnol/intro"]:visible')).to_have_count(1)
        expect(page.locator('a[href="/yo/langues/espagnol/parcours"]:visible')).to_have_count(1)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

        page.goto(base + "/trouver-un-prof")
        form = page.get_by_role("search").first
        expect(form.get_by_role("button", name="Rechercher")).to_be_visible()
        filters = form.locator("details")
        expect(filters.locator("select")).to_be_hidden()
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        if consent.is_visible():
            consent.click()
        filters.locator("summary").click()
        filters.locator("select").select_option("online")
        form.locator('input[type="text"]').first.fill("piano")
        form.locator('[type="submit"]').click()
        page.wait_for_url("**/trouver-un-prof?**#resultats")
        query = parse_qs(urlsplit(page.url).query)
        assert query["q"] == ["piano"] and query["format"] == ["online"]

        page.goto(base + "/cafe")
        more = page.get_by_role("button", name="Menu du Café")
        # The primary entrance control precedes supplemental media in the viewport.
        expect(page.locator('[data-cafe-step="entrance"] h1 + :is(a,button)')).to_be_in_viewport()
        more.click()
        cafe_menu = page.locator("nav:popover-open")
        expect(cafe_menu.locator('a[href="/yo"]')).to_be_visible()
        page.keyboard.press("Escape")
        expect(more).to_be_focused()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        print(width, "passed", flush=True)
        page.close()
    browser.close()
