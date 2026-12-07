"""Exercise the language picker against a running YoPratiqo app."""
import os
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import expect, sync_playwright

url = os.getenv("YO_LANGUAGE_CATALOG_URL", "http://127.0.0.1:3479/yo/langues")
executable = os.getenv("YO_TEST_BROWSER_EXECUTABLE")
with sync_playwright() as playwright:
    engine = getattr(playwright, os.getenv("YO_TEST_BROWSER", "chromium"))
    browser = engine.launch(executable_path=executable)
    for locale in ("fr", "en", "es"):
        for width, height in ((320, 568), (393, 852), (852, 393), (1352, 763)):
            phone = width < 768
            context = browser.new_context(viewport={"width": width, "height": height}, has_touch=True,
                                          color_scheme="dark" if width == 320 else "light",
                                          reduced_motion="reduce" if width == 393 else "no-preference")
            page = context.new_page()
            page.goto(f"{url}?lang={locale}")
            rows = page.locator("button.yo-course-row")
            expect(rows).to_have_count(8)
            assert page.get_by_test_id("yo-language-quick-start").evaluate("e => e.scrollWidth <= e.clientWidth")
            for i in range(8):
                trigger = rows.nth(i)
                if i % 2:
                    trigger.focus()
                    page.keyboard.press("Enter")
                else:
                    trigger.tap()
                sheet = page.get_by_role("dialog")
                expect(sheet).to_be_visible()
                assert sheet.evaluate("e => e.matches(':modal') && e.scrollWidth <= e.clientWidth")
                sheet.evaluate("e => Promise.all(e.getAnimations().map(a => a.finished))")
                box = sheet.bounding_box()
                assert box and box["x"] >= -1 and box["y"] >= -1
                assert box["y"] + box["height"] <= height + 1, (box, height)
                if phone:
                    assert abs(box["y"] + box["height"] - height) < 2
                else:
                    assert abs(box["x"] + box["width"] / 2 - width / 2) < 2
                primary = sheet.locator(".yo-course-primary")
                assert primary.get_attribute("href").startswith("/yo/langues/")
                assert "/intermediate" in sheet.locator('a[href*="/intermediate"]').get_attribute("href")
                for target in sheet.locator("a,button").all():
                    assert target.bounding_box()["height"] >= 44
                if i == 0:
                    last = sheet.locator("a").last
                    last.focus()
                    page.keyboard.press("Tab")
                    page.keyboard.press("Tab")
                    assert sheet.evaluate("e => e.contains(document.activeElement)")
                if i == 3:
                    page.mouse.click(1, 1)
                elif i == 2 and phone and engine.name == "chromium":
                    grip = sheet.locator(".yo-sheet-drag").bounding_box()
                    x, y = grip["x"] + grip["width"] / 2, grip["y"] + 18
                    session = context.new_cdp_session(page)
                    for event, dy in (("touchStart", 0), ("touchMove", 23), ("touchMove", 92)):
                        session.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": [{"x": x, "y": y + dy}]})
                    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                    session.detach()
                elif i % 2:
                    page.keyboard.press("Escape")
                else:
                    sheet.get_by_role("button").click()
                expect(sheet).to_have_count(0)
                expect(trigger).to_be_focused()

            # The primary destination comes only from a bookmark for this language.
            page.evaluate("localStorage.setItem('yo.study.last.es.v1', 'vocabulary/hotel')")
            page.reload()
            rows.nth(2).click()
            saved = page.get_by_role("dialog")
            destination = urlsplit(saved.locator(".yo-course-primary").get_attribute("href"))
            assert destination.path == "/yo/pratique/es/vocabulary"
            assert parse_qs(destination.query)["scene"] == ["hotel"]
            assert saved.locator('a[href*="/espagnol/demarrer"]').count() == 1
            page.keyboard.press("Escape")
            rows.nth(1).click()
            assert "/francais-quebec/demarrer" in page.get_by_role("dialog").locator(".yo-course-primary").get_attribute("href")
            page.keyboard.press("Escape")
            page.evaluate("localStorage.setItem('yo.study.last.es.v1', 'invalid/hotel')")
            page.reload()
            rows.nth(2).click()
            assert "/espagnol/demarrer" in page.get_by_role("dialog").locator(".yo-course-primary").get_attribute("href")
            context.close()
            print(locale, width, "passed", flush=True)
    context = browser.new_context(java_script_enabled=False)
    page = context.new_page()
    page.goto(url)
    fallback = page.locator("details[name=yo-quick-start-language]").nth(2)
    fallback.locator("summary").click()
    expect(fallback.locator('a[href*="/espagnol/demarrer"]')).to_be_visible()
    context.close()
    browser.close()
