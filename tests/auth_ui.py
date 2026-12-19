"""Smoke test the hosted configuration without creating users or sending emails."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    page = browser.new_page()
    page.set_default_timeout(6000)
    url=os.environ.get("GOBASE_TEST_URL","http://localhost:3000")
    page.goto(url)
    page.get_by_role("button",name="Sign in",exact=True).wait_for()
    page.get_by_role("button",name="Create account",exact=True).click()
    page.get_by_role("dialog").get_by_label("Email").wait_for()
    assert not page.get_by_text("Demo",exact=True).count()
    page.keyboard.press("Escape")
    assert page.get_by_role("button",name="Sign in",exact=True).is_visible()
    print("Sign-in and registration screens passed")

    page.get_by_role("button",name="Resend confirmation",exact=True).click()
    page.get_by_role("dialog").get_by_label("Email").wait_for()
    page.keyboard.press("Escape")
    page.goto(url+"?error_code=otp_expired")
    page.get_by_text("This confirmation link",exact=False).wait_for()
    page.get_by_role("button",name="Dismiss").click()
    assert not page.get_by_role("status").count()
    print("Resend form and expired-link guidance passed")
