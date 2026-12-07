"""Check the YoPratiqo map in a narrow course column and a wide host."""
import os

from playwright.sync_api import expect, sync_playwright

base = os.environ.get("PRODUCT_QA_URL", "http://127.0.0.1:3482")


def check_layout(course_map, side_by_side=False):
    header = course_map.locator("header").bounding_box()
    atlas = course_map.locator(".yo-shared-atlas").bounding_box()
    action = course_map.locator(".yo-shared-map-action").bounding_box()
    title = course_map.get_by_role("heading", name="Entrer dans la conversation")
    heading = title.bounding_box()
    line_height = title.evaluate("el => parseFloat(getComputedStyle(el).lineHeight)")

    assert heading["width"] >= 240, heading
    assert heading["height"] <= 2 * line_height + 1, heading
    assert abs(atlas["y"] - header["y"] - header["height"]) <= 16
    if side_by_side:
        assert action["x"] >= atlas["x"] + atlas["width"]
        assert abs(action["y"] - header["y"]) <= 1
    else:
        assert 0 <= action["y"] - atlas["y"] - atlas["height"] <= 16
    return round(heading["width"])


with sync_playwright() as playwright:
    engine = getattr(playwright, os.environ.get("PRODUCT_QA_BROWSER", "chromium"))
    browser = engine.launch(executable_path=os.environ.get("PRODUCT_QA_EXECUTABLE"))
    for width in (320, 393, 892, 1280):
        page = browser.new_page(viewport={"width": width, "height": 850}, locale="fr-CA", reduced_motion="reduce")
        page.goto(base + "/yo/langues/espagnol/parcours?lang=fr", wait_until="domcontentloaded")
        consent = page.get_by_role("button", name="Nécessaires seulement", exact=True)
        if consent.is_visible():
            consent.click()
        page.locator("summary").filter(has_text="Carte du parcours").first.click()
        course_map = page.locator(".yo-shared-world-map:visible")
        expect(course_map.get_by_role("heading", name="Rencontres hispanophones")).to_be_visible()
        expect(course_map.locator(".yo-shared-continue")).to_have_attribute(
            "href", page.locator(".yo-course-primary").get_attribute("href")
        )
        title_width = check_layout(course_map)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        atlas = course_map.locator(".yo-travel-atlas")
        atlas.locator("summary").click()
        expect(atlas).to_have_attribute("open", "")
        check_layout(course_map)
        atlas.locator("summary").click()
        course_map.get_by_role("button", name="Étapes suivantes").click()
        expect(course_map.locator(".yo-shared-atlas")).to_have_attribute("data-map-chapter", "1")
        course_map.get_by_role("button", name="Étapes précédentes").click()
        expect(course_map.locator(".yo-shared-atlas")).to_have_attribute("data-map-chapter", "0")
        if width == 1280:
            # Exercise the same map with room for two columns, at the same viewport width.
            course_map.evaluate("el => { el.parentElement.style.width = '900px'; }")
            check_layout(course_map, side_by_side=True)
        print(f"{width}px viewport, {title_width}px lesson title", flush=True)
        page.close()
    browser.close()
