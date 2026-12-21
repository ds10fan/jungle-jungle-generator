# Drives the page in the artifact viewer. Usage: look.py <actions.py>; the actions file gets `art`, `page`, `out`, `result`.
COMMAND, SHELL_DIR, RUNTIME_DIR, WORK_DIR = "/usr/local/bin/frame-emulator", "/opt/frame-emulator/sets/890d4d5fb2081bd7756fc59ffec9bbe8cd99813c8006d6e215751065a978ca28/shell", "/opt/frame-emulator/sets/890d4d5fb2081bd7756fc59ffec9bbe8cd99813c8006d6e215751065a978ca28/runtime", "/opt/frame-emulator/run"
SOURCE = "/home/claude/daylight"
import json, os, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright, TimeoutError as WaitTimeout
os.environ.setdefault("NO_PROXY", "127.0.0.1,localhost")
for name in ("NODE_OPTIONS", "NODE_PATH", "NODE_COMPILE_CACHE", "PLAYWRIGHT_NODEJS_PATH"):
    os.environ.pop(name, None)
os.environ["WS_NO_BUFFER_UTIL"] = os.environ["WS_NO_UTF_8_VALIDATE"] = "1"
out = tempfile.mkdtemp(prefix="look-", dir=WORK_DIR)
bare = lambda text: re.sub(r"\?[^\s:)]*", "", text)
actions = open(sys.argv[1]).read()
serve = subprocess.Popen([COMMAND, "serve", os.path.abspath(SOURCE), "--shell-dir", SHELL_DIR, "--runtime-dir", RUNTIME_DIR], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
try:
    ready = json.loads(serve.stdout.readline())
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(ready["cdp"])
        page = browser.contexts[0].new_page()
        errors = []
        page.on("console", lambda m: m.type == "error" and "Content-Security-Policy" not in m.text and "ERR_TUNNEL" not in m.text and errors.append(bare(m.text)[:300]))
        page.on("pageerror", lambda e: errors.append("uncaught: " + bare(e.stack or str(e))[:500]))
        page.set_viewport_size({"width": 1200, "height": 1000})
        page.goto(ready["shellUrl"])
        try:
            page.wait_for_function("() => (window.__frameEmulator?.diag()?.marks ?? []).some(m => m.ev === 'ready')", timeout=15000)
        except WaitTimeout:
            pass
        page.wait_for_timeout(800)
        art = next(f for f in page.frames if f.url.startswith(ready["contentOrigin"] + "/_f/"))
        result = {"dir": out}
        exec(actions)
        result["errors"] = errors[:10]
        print(json.dumps(result, ensure_ascii=False, indent=1))
finally:
    serve.terminate()
    try: serve.wait(timeout=10)
    except subprocess.TimeoutExpired: pass
