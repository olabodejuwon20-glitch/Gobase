"""Local public site checks against the same signed-out fixture as auth_ui.py."""
import os
import re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base = os.getenv("GOBASE_TEST_URL", "http://localhost:3181").rstrip("/")
assert re.fullmatch(r"http://(localhost|127\.0\.0\.1):\d+", base)
pages = [
    "/", "/features", "/solutions", "/integrations", "/pricing", "/security",
    "/docs", "/faq", "/contact", "/about", "/changelog", "/roadmap",
    "/support", "/terms", "/privacy", "/cookies",
]

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH") or "/usr/bin/chromium",
        args=["--no-sandbox"],
    )
    page = browser.new_page(reduced_motion="reduce")
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**/*", lambda route: route.abort())
    anchors = {}
    links = set()
    for route in pages:
        assert page.goto(base + route).status == 200, route
        page.locator("main h1").wait_for()
        assert page.locator("main h1").count() == 1, route
        assert "GoBase" in page.title(), route
        anchors[route] = set(page.locator("[id]").evaluate_all("els => els.map(e => e.id)"))
        for href in page.locator("a[href]").evaluate_all("els => els.map(e => e.href)"):
            if href.startswith(base + "/"):
                links.add((route, href))
        for width in (360, 768, 1080, 1440):
            page.set_viewport_size({"width":width, "height":850})
            page.evaluate("document.fonts.ready")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route,width)
            assert page.locator("main").evaluate("e => e.scrollWidth <= e.clientWidth+1"), (route,width)
        if route in ["/privacy", "/cookies", "/terms"]:
            assert page.get_by_text("Draft for review").is_visible()
            assert "noindex" in page.locator('meta[name=robots]').get_attribute("content")
    for source, href in links:
        target = urlsplit(href)
        assert target.path in anchors, (source,href)
        assert not target.fragment or target.fragment in anchors[target.path], (source,href)
    print("Public page layouts and links passed",len(pages),len(links))

    page.goto(base + "/")
    page.locator("header summary",has_text="Product").click()
    page.locator('header a[href="#demo"]').filter(has_text="Orders").click()
    page.locator("#demo h3",has_text="Orders").wait_for()
    page.locator("#fieldwork img").scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('#fieldwork img').naturalWidth > 0")
    page.locator("#faq summary").first.click()
    assert page.locator("#faq details[open]").count()==1
    page.set_viewport_size({"width":360,"height":800})
    page.get_by_role("button",name="Open menu").click()
    page.locator("header summary",has_text="Resources").click()
    page.locator("header a[href='/faq']").click()
    page.wait_for_url(base+"/faq")
    assert page.locator("main details").count() >= 8
    page.get_by_role("button",name="Open menu").click()
    page.keyboard.press("Escape")
    page.get_by_role("button",name="Open menu").wait_for()
    page.get_by_role("button",name="Open menu").click()
    page.get_by_role("link",name="Get started",exact=True).click()
    page.get_by_role("dialog").get_by_label("Email").wait_for()
    page.keyboard.press("Escape")
    page.goto(base+"/pricing")
    page.get_by_text("Ask about pilot access").click()
    page.wait_for_url(base+"/contact#pilot")
    page.locator("#pilot a[href='/support#contact']").click()
    page.wait_for_url(base+"/support#contact")
    page.get_by_text("Sign in to open a ticket").wait_for()
    assert page.goto(base+"/example-missing-page").status==404
    page.get_by_text("Back to GoBase",exact=True).wait_for()
    assert not errors, errors
    print("Feature picker, FAQs, mobile navigation, support pathway and 404 passed")
    browser.close()
