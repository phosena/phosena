"""Does the server answer everything the page needs? Run it while the server is running:

    python check_api.py 8780

It asks for every route in API.md, tries what another website would try, and sends one short test message to the model.
It changes nothing: settings are sent back unchanged, the message is marked as a test, and the card is answered with no.
Only Python's own library is used."""
import http.client
import json
import re
import sys
import threading
import time

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8780
HOME = f"127.0.0.1:{PORT}"
failures = 0


def check(name, good, why=""):
    global failures
    failures += not good
    print(f"{'ok  ' if good else 'FAIL'}  {name}" + ("" if good or not why else f"\n        {why}"))
    return bool(good)


def ask(method, path, body=None, headers=None, timeout=20):
    line = http.client.HTTPConnection("127.0.0.1", PORT, timeout=timeout)
    data = None if body is None else body if isinstance(body, str) else json.dumps(body)
    line.request(method, path, data, {"Host": HOME, **({"Content-Type": "application/json"} if data is not None else {}), **(headers or {})})
    answer = line.getresponse()
    raw = answer.read()
    try:
        value = json.loads(raw)
    except ValueError:
        value = raw.decode("utf8", "replace")
    return answer.status, value, answer.headers


def stream(method, path, body=None, timeout=180):
    """Every JSON object of a text/event-stream, as it arrives."""
    line = http.client.HTTPConnection("127.0.0.1", PORT, timeout=timeout)
    line.request(method, path, body and json.dumps(body), {"Host": HOME, "Content-Type": "application/json"})
    answer = line.getresponse()
    if answer.status != 200 or "text/event-stream" not in (answer.headers["Content-Type"] or ""):
        raise RuntimeError(f"status {answer.status}, type {answer.headers['Content-Type']}")
    for row in answer:
        if row.startswith(b"data:"):
            yield json.loads(row[5:])


def lists(name, path, keys, inside=None):
    status, value, _ = ask("GET", path)
    rows = value.get(inside) if inside and isinstance(value, dict) else value
    good = status == 200 and isinstance(rows, list) and all(isinstance(r, dict) and all(k in r for k in keys) for r in rows)
    check(name, good, f"wanted a list of objects with {', '.join(keys)}; got status {status}: {str(value)[:160]}")
    return rows if good else []


def main():
    try:
        status, page, headers = ask("GET", "/")
    except OSError as e:
        return check(f"a server on {HOME}", False, f"{e}. Start the AI first, or give its port: python check_api.py 8780")

    # the page and its files
    if not check("the page at /", status == 200 and 'id="orb"' in str(page), f"status {status}. If another program uses port {PORT}, give the AI's own port"):
        return                                             # never send anything to a program that isn't the AI
    policy = headers["Content-Security-Policy"] or ""
    check("the page may only load its own files", "default-src 'self'" in policy and "unsafe-eval" not in policy, f"Content-Security-Policy: {policy or 'missing'}")
    check("no old page after an update", "no-cache" in (headers["Cache-Control"] or "") or "no-store" in (headers["Cache-Control"] or ""), "Cache-Control: no-cache is missing")
    for name, kind in (("app.js", "javascript"), ("orb.js", "javascript"), ("style.css", "css"), ("type.woff2", "font")):
        status, _, headers = ask("GET", "/" + name)
        check(f"/{name}", status == 200 and kind in (headers["Content-Type"] or ""), f"status {status}, type {headers['Content-Type']}")
    for path in ("/../settings.json", "/..%2f..%2fsettings.json", "/%2e%2e/server.py", "/check_api.pyc"):
        check(f"{path} is not served", ask("GET", path)[0] in (400, 403, 404), "a file outside the page's list came back")

    # other websites
    check("another host name is refused", ask("GET", "/api/settings", headers={"Host": "evil.example"})[0] == 403, "check the Host header on every route")
    for origin in ("http://evil.example", "null", f"http://127.0.0.1:{PORT + 1}"):
        check(f"a write from {origin} is refused", ask("POST", "/api/settings", {}, {"Origin": origin})[0] == 403, "check the Origin header on every write")
    check("a write that isn't JSON is refused", ask("POST", "/api/settings", "{}", {"Content-Type": "text/plain"})[0] in (400, 403, 415), "a form on another site can send text/plain")

    # settings
    status, s, _ = ask("GET", "/api/settings")
    s = s if isinstance(s, dict) else {}
    for key, kind in (("ai_name", str), ("user_name", str), ("personality", str), ("languages", str), ("features", list), ("first_run_done", bool)):
        check(f"settings: {key}", isinstance(s.get(key), kind), f"wanted {kind.__name__}, got {s.get(key)!r}")
    for key, allowed in (("reply_length", ("short", "normal", "detailed")), ("theme", ("dark", "light", "auto")), ("orb_level", (1, 2, 3)), ("motion", ("auto", "on", "off"))):
        check(f"settings: {key}", s.get(key) in allowed, f"wanted one of {allowed}, got {s.get(key)!r}")
    check("settings: accent", bool(re.fullmatch(r"#[0-9a-f]{6}", str(s.get("accent")), re.I)), f"wanted #rrggbb, got {s.get('accent')!r}")
    check("settings: every feature has a name and is on or off", all(isinstance(f, dict) and f.get("name") and isinstance(f.get("on"), bool) for f in s.get("features") or []), str(s.get("features"))[:160])
    if "senses" in s:
        check("settings: every sense has a name and is on or off", all(isinstance(x, dict) and x.get("name") and isinstance(x.get("on"), bool) for x in s["senses"]), str(s["senses"])[:160])
    status, back, _ = ask("POST", "/api/settings", {"ai_name": s.get("ai_name")})
    check("saving returns the whole settings object", status == 200 and isinstance(back, dict) and set(back) >= {"ai_name", "accent", "features"}, f"status {status}: {str(back)[:160]}")
    for bad in ({"accent": "red;}"}, {"theme": "<b>"}, {"orb_level": 99}, {"motion": 7}):
        ask("POST", "/api/settings", bad)
        key = next(iter(bad))
        now = ask("GET", "/api/settings")[1]
        if not check(f"a wrong {key} is not saved", isinstance(now, dict) and now.get(key) == s.get(key), f"{bad[key]!r} was accepted"):
            ask("POST", "/api/settings", {key: s.get(key)})

    # the lists behind the pages
    lists("chats", "/api/chats", ("id", "title", "created"))
    lists("deleted chats", "/api/chats?deleted=1", ("id", "title", "created"))
    lists("memories", "/api/memories?q=", ("id", "text", "created"))
    lists("activity", "/api/audit", ("time", "tool", "result", "approved_by"))
    lists("things to know at the first start", "/api/firstrun", ("text",), "problems")
    examples = ask("GET", "/api/firstrun")[1]
    check("examples to try", isinstance(examples, dict) and all(isinstance(x, str) for x in examples.get("examples", [0])), str(examples)[:160])
    lists("waiting cards", "/api/confirm", ("card_id",))

    # the live line
    heard, ended = [], []

    def listen():
        try:
            for event in stream("GET", "/events"):
                heard.append(event)
        except Exception as e:
            ended.append(e)

    def wait_for(test, seconds=5):
        end = time.time() + seconds
        while time.time() < end and not any(test(e) for e in heard):
            time.sleep(.05)
        return any(test(e) for e in heard)

    threading.Thread(target=listen, daemon=True).start()
    check("/events opens with hello", wait_for(lambda e: e.get("type") == "hello") and heard[0].get("type") == "hello", f"heard {heard[:2]} {ended}")

    # one answer
    chats = ask("GET", "/api/chats")[1]
    begin, events, first = time.time(), [], None
    try:
        for e in stream("POST", "/api/chat", {"message": "Reply with one short friendly sentence.", "chat_id": None, "deep": False, "stream": True, "test": True}):
            events.append(e)
            if e.get("type") == "token" and first is None:
                first = time.time() - begin
        done = events[-1] if events and events[-1].get("type") == "done" else {}
        text = "".join(e["text"] for e in events if e.get("type") == "token")
        check(f"an answer, first words after {first or 0:.1f} s", bool(text.strip()), f"no token events: {str(events)[:200]}")
        check("the answer ends with done, and its reply is what was streamed", done.get("reply", "").strip() == text.strip(), f"last event: {str(events[-1:])[:200]}")
        check("the orb was told: thinking, then idle", wait_for(lambda e: e.get("data") == {"state": "thinking"}) and wait_for(lambda e: e.get("data") == {"state": "idle"}), f"heard {[e.get('type') for e in heard]}")
    except Exception as e:
        check("an answer from the model", False, str(e))
    check("a test message leaves no chat behind", ask("GET", "/api/chats")[1] == chats, "tag what a test saves, and keep it out of the lists")
    check("an empty message is refused", ask("POST", "/api/chat", {"message": " "})[0] == 400)

    # changing a memory. A real one only gets its own words again
    status, value, _ = ask("POST", "/api/memories/999999999", {"text": "made up"})
    check("a memory that isn't there can't be changed", status >= 400 and isinstance(value, dict) and bool(value.get("error")), f"status {status}: {str(value)[:160]}")
    mine = ask("GET", "/api/memories?q=")[1]
    if isinstance(mine, list) and mine:
        path, words = f"/api/memories/{mine[0]['id']}", mine[0]["text"]
        status, value, _ = ask("POST", path, {"text": words})
        check("a memory can be changed", status == 200 and isinstance(value, dict) and all(value.get(k) == mine[0][k] for k in ("id", "text")), f"status {status}: {str(value)[:160]}")
        for name, bad in (("an empty memory", " "), ("a password as a memory", "my password is Tr0ub4dor&3")):
            status, value, _ = ask("POST", path, {"text": bad})
            if not check(f"{name} is refused", status >= 400 and isinstance(value, dict) and bool(value.get("error")), f"status {status}: {str(value)[:160]}"):
                ask("POST", path, {"text": words})
    else:
        print("      changing a memory: not tested, because none is saved yet. Tell it to remember something and run this again")

    # the yes or no card, answered with no
    before = ask("GET", "/api/memories?q=")[1]
    status, value, _ = ask("POST", "/api/memories/forget-all", {})
    card = value.get("card") if isinstance(value, dict) else None
    if check("forgetting everything asks first", isinstance(card, dict) and card.get("card_id") and card.get("risk") == "destructive", str(value)[:200]):
        check("the card says what will happen", bool(card.get("title")) and bool(card.get("preview") or card.get("details")), str(card)[:200])
        check("the card is on the live line", wait_for(lambda e: e.get("type") == "confirm.ask" and e.get("data", {}).get("card_id") == card["card_id"]), "send confirm.ask with the card as data")
        waiting = [c for c in lists("the card is waiting", "/api/confirm", ("card_id", "expires_in")) if c["card_id"] == card["card_id"]]
        check("it knows how long is left", bool(waiting) and 0 < waiting[0]["expires_in"] <= 120, str(waiting)[:160])
        status, value, _ = ask("POST", "/api/confirm", {"card_id": card["card_id"], "allow": False})
        check("no means no", status == 200 and bool(value.get("result")) and ask("GET", "/api/memories?q=")[1] == before, str(value)[:160])
        ask("POST", "/api/confirm", {"card_id": card["card_id"], "allow": True})
        ask("POST", "/api/confirm", {"card_id": "made-up", "allow": True})
        check("a used or made-up card does nothing", ask("GET", "/api/memories?q=")[1] == before, "memories changed")
    status, value, _ = ask("POST", "/api/kill", {})
    check("stop everything", status == 200 and isinstance(value, dict) and "stopped" in value, str(value)[:160])


main()
print("\nEverything the page needs is there." if not failures else f"\n{failures} to fix. API.md says what each one should be.")
sys.exit(failures > 0)
