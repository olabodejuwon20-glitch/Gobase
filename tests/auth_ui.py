"""Smoke test the hosted configuration without creating users or sending emails."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or (None if os.getenv("CI") else "/usr/bin/chromium"), args=["--no-sandbox"])
    page = browser.new_page()
    page.set_default_timeout(6000)
    url=os.environ.get("GOBASE_TEST_URL","http://localhost:3000")
    page.goto(url)
    for width in [360,1280]:
        page.set_viewport_size({"width":width,"height":850})
        for role in ["Agencies","Developers","Business owners"]:
            button=page.locator("#who-its-for").get_by_role("button",name=role,exact=False)
            button.click()
            assert button.get_attribute("aria-pressed")=="true"
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.get_by_role("button",name="Sign in",exact=True).wait_for()
    page.locator("#sign-in").get_by_role("button",name="Create account",exact=True).click()
    page.get_by_role("dialog").get_by_label("Email").wait_for()
    assert not page.get_by_text("Demo",exact=True).count()
    page.keyboard.press("Escape")
    assert page.get_by_role("button",name="Sign in",exact=True).is_visible()
    print("Sign-in and registration screens passed")

    # Exercise both confirmation policies independently of the backing project.
    for enabled in [True, False]:
        page.route("**/auth/v1/settings", lambda route: route.fulfill(json={"mailer_autoconfirm": enabled}))
        with page.expect_response("**/auth/v1/settings"):
            page.goto(url)
        page.get_by_role("button",name="Resend confirmation",exact=True).wait_for(state="hidden" if enabled else "visible")
    page.get_by_role("button",name="Resend confirmation",exact=True).click()
    page.get_by_role("dialog").get_by_label("Email").wait_for()
    page.keyboard.press("Escape")
    page.goto(url+"?error_code=otp_expired")
    page.get_by_text("This confirmation link",exact=False).wait_for()
    page.get_by_role("button",name="Dismiss").click()
    assert not page.get_by_role("status").count()
    print("Resend form and expired-link guidance passed")
