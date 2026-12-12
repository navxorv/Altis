"""Run against a local Vite server with Python Playwright installed.

    npm run dev
    python tests/updater_ui.py

Updater responses are mocked; no installer is downloaded or executed.
"""

import re
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


UPDATER_MOCK = """
export async function check() {
  const state = window.__updaterTest;
  state.checks++;
  await new Promise(resolve => setTimeout(resolve, 200));
  if (state.mode === 'error') throw new Error('missing update manifest');
  if (state.mode === 'latest') return null;
  return {
    version: '1.1.1', currentVersion: '1.1.0', body: 'Updater test release',
    async download(callback) {
      state.downloads++;
      callback({event: 'Started', data: {contentLength: 100}});
      callback({event: 'Progress', data: {chunkLength: 50}});
      await new Promise(resolve => setTimeout(resolve, 300));
      if (state.failDownload) {
        state.failDownload = false;
        throw new Error('simulated download failure');
      }
      callback({event: 'Progress', data: {chunkLength: 50}});
      callback({event: 'Finished'});
    },
    async install() {
      state.installs++;
      await new Promise(resolve => setTimeout(resolve, 300));
      if (state.failInstall) {
        state.failInstall = false;
        throw new Error('simulated install failure');
      }
    },
    async close() { state.closed++; }
  };
}
"""


def desktop_updater_only(route):
    response = route.fetch()
    body, replacements = re.subn(
        r'import \{ isTauriRuntime \} from "[^"]+";',
        "const isTauriRuntime = () => true;",
        response.text(),
    )
    assert replacements == 1, "Could not isolate the mocked desktop updater"
    route.fulfill(response=response, body=body)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    try:
        page = browser.new_page(viewport={"width": 1040, "height": 720})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("""
          window.__updaterTest = {
            checks: 0, downloads: 0, installs: 0, closed: 0, restarts: 0,
            mode: 'latest', failDownload: true, failInstall: true
          };
        """)
        page.route("**/src/components/UpdatePrompt.tsx*", desktop_updater_only)
        page.route(
            "**/*@tauri-apps_plugin-updater.js*",
            lambda route: route.fulfill(content_type="text/javascript", body=UPDATER_MOCK),
        )
        page.route(
            "**/*@tauri-apps_plugin-process.js*",
            lambda route: route.fulfill(
                content_type="text/javascript",
                body="export async function relaunch() { window.__updaterTest.restarts++; }",
            ),
        )
        page.goto("http://localhost:1420")
        page.wait_for_load_state("networkidle")
        check_button = page.get_by_role("button", name="Check for updates", exact=True)
        page.wait_for_function("window.__updaterTest.checks >= 1")
        expect(check_button).to_be_enabled()

        before = page.evaluate("window.__updaterTest.checks")
        check_button.click()
        expect(page.get_by_role("button", name="Checking...", exact=True)).to_be_disabled()
        page.evaluate("""() => {
          for (let i = 0; i < 3; i++) window.dispatchEvent(new Event('altis:check-updates'));
        }""")
        expect(check_button).to_be_enabled()
        assert page.evaluate("window.__updaterTest.checks") == before + 1

        page.evaluate("window.__updaterTest.mode = 'error'")
        check_button.click()
        expect(page.get_by_role("alert")).to_contain_text("Could not check for updates")
        expect(page.get_by_role("button", name="Downloads", exact=True)).to_be_visible()

        page.evaluate("window.__updaterTest.mode = 'available'")
        page.get_by_role("button", name="Try again", exact=True).click()
        expect(page.get_by_role("heading", name="Update available", exact=True)).to_be_visible()
        page.get_by_role("button", name="Update now", exact=True).click()
        expect(page.get_by_role("progressbar", name="Update download")).to_have_attribute("aria-valuenow", "50")
        expect(page.get_by_role("button", name="Downloading...", exact=True).last).to_be_disabled()
        expect(page.get_by_role("alert")).to_contain_text("Could not download and verify")

        page.get_by_role("button", name="Try again", exact=True).click()
        expect(page.get_by_role("heading", name="Installing update", exact=True)).to_be_visible()
        expect(page.get_by_role("alert")).to_contain_text("Could not start the installer")
        assert page.evaluate("window.__updaterTest.downloads") == 2

        page.get_by_role("button", name="Try again", exact=True).click()
        expect(page.get_by_role("heading", name="Update installed", exact=True)).to_be_visible()
        assert page.evaluate("window.__updaterTest.downloads") == 2
        assert page.evaluate("window.__updaterTest.installs") == 2
        page.get_by_role("button", name="Restart Altis", exact=True).click()
        page.wait_for_function("window.__updaterTest.restarts === 1")
        assert page.evaluate("window.__updaterTest.restarts") == 1
        assert not errors, errors
        screenshot = Path(tempfile.gettempdir()) / "altis-updater-test.png"
        page.screenshot(path=str(screenshot))
        print("PASS: single-flight checks, error recovery, download/install retries, and restart")
        print(f"Screenshot: {screenshot}")
    finally:
        browser.close()
