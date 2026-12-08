"""Exercise the public YoPratiqo course flow at phone and desktop widths."""
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3482")

with sync_playwright() as playwright:
    engine = getattr(playwright, os.environ.get("PRODUCT_QA_BROWSER", "chromium"))
    browser = engine.launch(executable_path=os.environ.get("PRODUCT_QA_EXECUTABLE"))
    for width, height in [(320, 568), (393, 852), (1440, 900)]:
        page = browser.new_page(viewport={"width": width, "height": height}, locale="fr-CA", reduced_motion="reduce")
        page.set_default_timeout(18000)
        page.goto(base + "/yo/langues/italien/parcours?lang=fr", wait_until="domcontentloaded")
        scope = page.locator("[data-yoppo-onboarding]")
        first = scope.get_by_role("button", name="Je pars de zéro", exact=True)
        expect(first).to_be_in_viewport()
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        if consent.is_visible():
            consent.click()
        assert scope.locator(".yj-options").bounding_box()["y"] < scope.locator(".product-disclosure").bounding_box()["y"]
        scope.get_by_role("button", name="Choisir ma mission", exact=True).click()
        expect(scope.get_by_role("combobox")).to_be_visible()
        scope.get_by_role("button", name="Commencer ici", exact=True).click()
        travel = page.locator(".italian-travel[data-journal]")
        expect(travel).to_be_visible()
        skip = page.get_by_role("button", name="Passer", exact=True)
        if skip.is_visible():
            skip.click()
        current = travel.locator("[data-travel-continue]")
        expect(current).to_be_in_viewport()
        expect(travel.locator(".yo-travel-atlas")).not_to_have_attribute("open", "")
        assert current.bounding_box()["y"] < travel.locator(".travel-stage").bounding_box()["y"]
        current.click()
        mission = page.locator("[data-yoppo-mission-window]")
        expect(mission).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

        page.goto(base + "/yo/langues/allemand/parcours?lang=fr", wait_until="domcontentloaded")
        dashboard = page.locator("main")
        start = dashboard.locator(".yo-course-primary")
        expect(start).to_have_count(1)
        expect(start).to_be_in_viewport()
        assert urlsplit(start.get_attribute("href")).path.endswith("/parcours/u01")
        course_map = dashboard.locator("details").filter(has=page.get_by_text("Carte du parcours", exact=True)).first
        expect(course_map).not_to_have_attribute("open", "")
        course_map.locator("summary").first.click()
        expect(course_map).to_have_attribute("open", "")
        course_map.locator("summary").first.click()
        start.click()
        page.wait_for_url("**/parcours/u01?**")
        expect(page.locator('[data-course-unit="u01"]')).to_be_visible()
        print(f"{width} × {height} passed", flush=True)
        page.close()
    browser.close()
