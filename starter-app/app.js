"use strict";
/* The page of your AI. It talks to the local server through the routes in API.md and draws everything itself.

   Text from the model, a file, a mail or the web is only ever placed as plain text: never as HTML, never as a link.
   Opened straight from its folder, or with ?preview, it shows made-up answers from preview.js instead of a server:
   index.html?name=Ada&you=Sam&colour=35b6ff&theme=light

   A feature adds its own page with one small file. See "A page for a feature" in API.md. */
const App = (() => {
  const $ = id => document.getElementById(id), root = document.documentElement;
  const query = new URLSearchParams(location.search), previewing = location.protocol === "file:" || query.has("preview");
  const daylight = matchMedia("(prefers-color-scheme: light)"), keepStill = matchMedia("(prefers-reduced-motion: reduce)");
  const log = $("log"), input = $("input"), orbBox = $("orb");

  let settings = null, orb = null, state = "idle", online = true;
  let place = "home";                                      // home, talk, or the id of a page
  let chat = null, running = null;                         // the open chat, and the answer being written (an AbortController)

  // ---------- small helpers ----------
  function el(tag, props, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) if (k in node && !k.startsWith("aria-")) node[k] = v; else node.setAttribute(k, v);
    node.append(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false));
    return node;
  }
  const button = (text, onclick, className = "quiet") => el("button", { type: "button", textContent: text, onclick, className });
  const row = (main, small, ...ends) => el("div", null, el("div", null, main, small ? el("small", { textContent: small }) : null), ends);
  const empty = text => el("p", { className: "empty", textContent: text });
  const when = seconds => new Date(seconds * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const upper = text => text ? text[0].toUpperCase() + text.slice(1) : "";
  const ready = () => { if (matchMedia("(hover: hover)").matches) input.focus({ preventScroll: true }); };   // not on a phone: it would open the keyboard
  function toast(text) {
    const box = $("toast"); box.textContent = text; box.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(() => { box.hidden = true; }, 5000);
  }
  const failed = e => toast(`That didn't work: ${e.message}`);

  // ---------- the server ----------
  async function api(path, body, method = body ? "POST" : "GET") {
    if (previewing) return Preview.api(path, body, method);
    const answer = await fetch(path, { method, ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    const data = await answer.json().catch(() => ({}));
    if (!answer.ok) throw new Error(data.error || `the server said ${answer.status}.`);
    return data;
  }
  async function* stream(body, signal) {                   // an answer, piece by piece
    if (previewing) { yield* Preview.chat(body, signal); return; }
    const headers = { "Content-Type": "application/json" };
    const answer = await fetch("/api/chat", { method: "POST", signal, headers, body: JSON.stringify({ ...body, stream: true }) });
    if (!answer.ok) throw new Error((await answer.json().catch(() => ({}))).error || `the server said ${answer.status}.`);
    const reader = answer.body.getReader(), decoder = new TextDecoder();
    for (let rest = ""; ;) {
      const { done, value } = await reader.read(); if (done) return;
      const blocks = (rest + decoder.decode(value, { stream: true })).split(/\r?\n\r?\n/); rest = blocks.pop();
      for (const block of blocks) {
        const data = block.split(/\r?\n/).filter(line => line.startsWith("data:")).map(line => line.slice(5)).join("\n");
        if (data) yield JSON.parse(data);
      }
    }
  }

  // ---------- the look: one colour in, everything else worked out ----------
  const parts = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const linear = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const light = hex => parts(hex).reduce((sum, v, i) => sum + linear(v / 255) * [.2126, .7152, .0722][i], 0);
  const contrast = (a, b) => { const [low, high] = [light(a), light(b)].sort((x, y) => x - y); return (high + .05) / (low + .05); };
  const blend = (a, b, k) => "#" + parts(a).map((v, i) => Math.round(v + (parts(b)[i] - v) * k).toString(16).padStart(2, "0")).join("");
  function readable(colour, ground) {                      // the same colour, lighter or darker until text in it can be read (4.5 to 1)
    const end = light(ground) > .5 ? "#000000" : "#ffffff";
    for (let k = 0; k < 1; k += .04) if (contrast(blend(colour, end, k), ground) >= 4.6) return blend(colour, end, k);
    return end;
  }
  const foreign = text => /[\u0100-\u0130\u0132-\u0151\u0154-\u024f\u1e00-\u1eff]/.test(text);      // Latin letters that the shipped font doesn't have
  function shardOf(name) {                                 // one piece of this orb: the Send button and the bullets have its shape
    const reach = s => Math.max(...s.poly.map(v => Math.hypot(v[0] - s.middle[0], v[1] - s.middle[1])));
    const odd = s => Math.abs(s.room / reach(s) - .72);    // broken glass, but with room for the arrow
    const best = Orb.cut(name).shards.filter(s => s.poly.length > 4).sort((a, b) => odd(a) - odd(b))[0];
    if (!best) return "polygon(50% 0, 100% 40%, 80% 100%, 20% 100%, 0 40%)";
    const percent = v => (50 + v / reach(best) * 50).toFixed(1) + "%";
    return `polygon(${best.poly.map(v => percent(v[0] - best.middle[0]) + " " + percent(best.middle[1] - v[1])).join(", ")})`;
  }
  function dress() {
    const s = settings, theme = s.theme === "light" || (s.theme === "auto" && daylight.matches) ? "light" : "dark";
    Object.assign(root.dataset, { theme, motion: s.motion || "auto", type: foreign(s.ai_name + s.user_name) ? "system" : "own" });
    root.style.setProperty("--accent", s.accent);
    root.style.setProperty("--accent-text", readable(s.accent, theme === "light" ? "#ffffff" : "#000000"));
    root.style.setProperty("--on-accent", contrast(s.accent, "#000000") >= contrast(s.accent, "#ffffff") ? "#000" : "#fff");
    for (const node of document.querySelectorAll(".ai-name")) node.textContent = s.ai_name;
    document.title = s.ai_name; input.placeholder = `Ask ${s.ai_name} anything`;
    $("mic").hidden = !s.voice; $("deep").hidden = s.deep === false;
    const inUse = (s.senses || []).filter(x => x.active ?? x.on).map((x, i) => i ? (x.label || x.name).toLowerCase() : upper(x.label || x.name));
    const names = [inUse.slice(0, -1).join(", "), inUse.at(-1)].filter(Boolean).join(" and ");                         // in sight for as long as it is on
    $("senses").replaceChildren(...(names ? [button(names + (inUse.length > 1 ? " are on" : " is on"), () => go("settings"))] : []));
    const key = [s.ai_name, s.accent, theme].join("|");
    if (dress.key !== key) {
      dress.key = key; const icon = Orb.mark(s.ai_name, s.accent, 96, theme).toDataURL();
      $("mark").src = icon; $("icon").href = icon; root.style.setProperty("--shard", shardOf(s.ai_name));
    }
    const level = s.orb_level || 2, look = { name: s.ai_name, accent: s.accent, theme, level, motion: s.motion || "auto" };
    if (orb) orb.look(look); else { orb = Orb.create(orbBox, look); lamp(); }
    orbBox.classList.toggle("calm", level === 1);
  }

  const GLOW = { idle: .62, listening: .88, thinking: 1, speaking: .95, error: .9, off: .06 };
  const WORDS = { idle: "Ready", listening: "Listening", thinking: "Thinking", speaking: "Speaking", error: "Something went wrong", off: "Not running" };
  function feel(next) {
    if (!WORDS[next]) return;
    state = next; orb?.set(next); $("status").textContent = WORDS[next]; root.style.setProperty("--glow", GLOW[next]);
    clearTimeout(feel.timer); if (next === "error") feel.timer = setTimeout(() => feel("idle"), 1600);
  }
  const middle = box => ({ "--lx": Math.round(box.left + box.width / 2) + "px", "--ly": Math.round(box.top + box.height / 2) + "px" });
  function lamp() {                                        // tell the glass on the page where its light stands
    const box = orbBox.getBoundingClientRect();
    if (box.width) for (const [k, v] of Object.entries(middle(box))) root.style.setProperty(k, v);
  }
  function stand(at) {                                     // home: the orb in the middle. talk: at the side. It flies there, and the light goes along
    const spot = $(at === "home" ? "stage" : "dock"), bar = document.querySelector(".bar");
    if (root.dataset.at === at && orbBox.parentElement === spot) return lamp();
    const from = orbBox.getBoundingClientRect(), barFrom = bar.getBoundingClientRect();
    root.dataset.at = at; spot.append(orbBox); lamp();
    const to = orbBox.getBoundingClientRect(), barTo = bar.getBoundingClientRect();
    if (settings.motion === "off" || (settings.motion !== "on" && keepStill.matches) || !from.width || !to.width) return;
    const how = { duration: 780, easing: "cubic-bezier(.3, .85, .2, 1)" }, size = from.width / to.width;
    orb.look({ detail: Math.max(1, Math.min(2.4, size)) });
    orbBox.animate([
      { transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${size})`, zIndex: 3 },
      { transformOrigin: "0 0", transform: "none", zIndex: 3 },
    ], how).onfinish = () => orb.look({ detail: 1 });
    root.animate([middle(from), middle(to)], how);
    if (barFrom.width && barTo.width) bar.animate([{ top: barFrom.top - barTo.top + "px" }, { top: "0px" }], how);
  }

  // ---------- the chat ----------
  function inline(text) {                                  // **bold** and `code`
    return text.split(/(\*\*[^*\n]+?\*\*|`[^`\n]+?`)/).map(part => {
      if (/^\*\*.+\*\*$/.test(part)) return el("strong", { textContent: part.slice(2, -2) });
      return /^`.+`$/.test(part) ? el("code", { textContent: part.slice(1, -1) }) : part;
    });
  }
  function write(box, text) {                              // paragraphs, lists, headings, bold and code. Nothing else, and never HTML
    const out = []; let lines = [], list = null, code = null;
    const flush = () => { if (lines.length) out.push(el("p", null, lines.map((line, i) => [i ? el("br") : null, inline(line)]))); lines = []; };
    for (const line of text.split(/\r?\n/)) {
      const item = line.match(/^\s*(?:([-*\u2022])|(\d{1,3})[.)])\s+(.*)$/), head = line.match(/^\s*#{1,5}\s+(.*)$/);
      if (/^\s*```/.test(line)) {
        if (code) code = null; else { flush(); list = null; code = el("code"); out.push(el("pre", { tabIndex: 0 }, code)); }
      } else if (code) code.append(line + "\n");
      else if (item) {
        const kind = item[1] ? "ul" : "ol"; flush();
        if (list?.localName !== kind) { list = el(kind, kind === "ol" ? { start: +item[2] } : null); out.push(list); }
        list.append(el("li", null, inline(item[3])));
      } else if (head) { flush(); list = null; out.push(el("h3", null, inline(head[1]))); }
      else if (!line.trim()) flush();
      else if (list && /^\s/.test(line)) list.lastChild.append(" ", ...inline(line.trim()));
      else { list = null; lines.push(line); }
    }
    flush(); box.replaceChildren(...out); box.classList.toggle("foreign", foreign(text));
  }
  const mine = text => log.append(el("div", { className: "mine lit" + (foreign(text) ? " foreign" : ""), dir: "auto", textContent: text }));
  const credit = (node, sources) => { if (sources?.length) node.append(el("p", { className: "from", textContent: "From " + sources.join(", ") })); };
  function theirs(text = "", steps = "", sources = []) {
    const trace = el("p", { className: "trace", hidden: !steps, textContent: upper(steps) }), words = el("div", { className: "words", dir: "auto" });
    const node = el("div", { className: "theirs" }, trace, words);
    write(words, text); credit(node, sources); log.append(node); return { node, trace, words };
  }
  const detail = () => button("More detail", () => say("Tell me more, in more detail.", true));
  const following = () => place === "talk" && innerHeight + scrollY > root.scrollHeight - 140;
  const down = () => scrollTo(0, root.scrollHeight);
  const busy = () => toast(`${settings.ai_name} is still answering. Stop it first, or wait a moment.`);

  async function say(text, deep) {
    text = text.trim(); if (!text) return;
    if (running) return busy();
    if (place !== "talk") { place = "talk"; if (location.hash) history.replaceState(null, "", location.pathname + location.search); arrange(); }
    log.querySelectorAll(".theirs > .ends").forEach(node => node.remove());
    mine(text); const { node, trace, words } = theirs(), steps = []; let full = "", due = 0, note = "", done = {};
    running = new AbortController(); root.dataset.busy = ""; $("send").setAttribute("aria-label", "Stop");
    node.classList.add("busy"); node.setAttribute("aria-busy", "true"); down(); feel("thinking");
    const paint = () => { due = 0; const follow = following(); write(words, full); if (follow) down(); };
    try {
      const ask = { message: text, chat_id: chat, deep: !!deep || $("deep").getAttribute("aria-pressed") === "true", test: query.has("test") };
      for await (const e of stream(ask, running.signal)) {
        if (e.type === "chat") chat = e.chat_id;
        else if (e.type === "token") { full += e.text; due = due || requestAnimationFrame(paint); }
        else if (e.type === "trace") { if (steps.at(-1) !== e.text) steps.push(e.text); trace.textContent = upper(steps.join(", ")); trace.hidden = false; }
        else if (e.type === "card") show(e.card);
        else if (e.type === "done") done = e;
      }
    } catch (e) {
      if (e.name === "AbortError") note = "You stopped this answer.";
      else { note = e instanceof TypeError ? `${settings.ai_name} can't be reached.` : `That didn't work: ${e.message}`; feel("error"); }
    }
    cancelAnimationFrame(due); running = null; delete root.dataset.busy; $("send").setAttribute("aria-label", "Send");
    const follow = following(); full = full || done.reply || ""; write(words, full);
    node.classList.remove("busy"); node.removeAttribute("aria-busy");
    if (note) node.append(el("p", { className: "note", textContent: note }));
    credit(node, done.sources);
    const copy = () => navigator.clipboard.writeText(full).then(() => toast("Copied."));
    if (full && !done.card) node.append(el("div", { className: "ends" }, detail(), button("Copy", copy)));
    if (follow) down(); if (state === "thinking") feel("idle");
    recent();
  }
  async function resume(id) {                              // open an older chat
    if (running) { if (id !== chat) busy(); place = "talk"; return arrange(); }
    const lines = await api("/api/chats/" + id);
    chat = id; place = "talk"; log.replaceChildren(); arrange();
    for (const m of lines) if (m.role === "user") mine(m.text); else theirs(m.text, m.trace, m.sources);
    if (log.lastChild?.classList.contains("theirs")) log.lastChild.append(el("div", { className: "ends" }, detail()));
    down(); recent(); ready();
  }
  function fresh() {
    running?.abort(); chat = null; place = "home"; log.replaceChildren();
    if (location.hash) history.pushState(null, "", location.pathname + location.search);
    arrange(); recent(); ready();
  }
  async function recent() {
    const list = await api("/api/chats").catch(() => []);
    const entry = (text, id, here) => { const b = button(text, () => go(id), ""); if (here) b.setAttribute("aria-current", "page"); return b; };
    const last = list.slice(0, 14).map(c => entry(upper(c.title) || "Untitled", "chat-" + c.id, c.id === chat && place === "talk"));
    $("recent").replaceChildren(...last, ...(list.length ? [entry("All chats", "chats", place === "chats")] : []));
  }

  // ---------- the yes or no card ----------
  let card = null, cardTimer = 0;
  function show(c) {
    if (!c || c.card_id === card?.card_id) return;
    card = c; const box = $("card"), left = c.expires_in ?? 120, bar = $("card-time");
    const line = d => [el("dt", { textContent: d.label }), el("dd", { dir: "auto", textContent: d.value })];
    box.dataset.risk = c.risk || "outward"; $("card-title").textContent = c.title || "Allow this?"; $("allow").textContent = c.yes || "Allow";
    $("card-text").replaceChildren(c.details ? el("dl", null, c.details.map(line)) : c.preview || "");
    if (!box.open) box.showModal();
    $("cancel").focus(); clearTimeout(cardTimer); bar.getAnimations().forEach(a => a.cancel());
    bar.animate([{ transform: `scaleX(${Math.min(1, left / 120)})` }, { transform: "scaleX(0)" }], { duration: left * 1000, fill: "forwards" });
    cardTimer = setTimeout(() => { hide(); toast("The card closed by itself. Nothing was done."); }, left * 1000);
  }
  function hide() { clearTimeout(cardTimer); card = null; if ($("card").open) $("card").close(); }
  async function answer(allow) {
    const c = card; hide(); if (!c) return;
    try {
      const { result } = await api("/api/confirm", { card_id: c.card_id, allow }); toast(result || (allow ? "Done." : "Nothing was done."));
      if (pages[place]) open(place);
      show((await api("/api/confirm"))[0]);
    } catch (e) { failed(e); }
  }
  async function stopAll() {
    running?.abort(); hide();
    try { await api("/api/kill", {}); toast("Everything is stopped."); feel("idle"); } catch (e) { failed(e); }
  }

  // ---------- pages ----------
  const pages = {}, page = (id, label, draw) => { pages[id] = { label, draw }; };
  const go = id => { if (location.hash === "#" + id) open(id); else location.hash = id; };
  function menu(open) { document.body.classList.toggle("open", open); $("menu").setAttribute("aria-expanded", open); $("menu").textContent = open ? "Close" : "Menu"; }
  function mark() { for (const b of $("pages").children) if (b.dataset.page === place) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
  function arrange() {                                     // what is on screen: the talk or a page
    const talk = place === "home" || place === "talk"; menu(false); mark();
    if (talk) { $("page").hidden = true; $("talk").hidden = false; }
    stand(place === "home" ? "home" : "talk");              // both places have to be there while the orb flies from one to the other
    if (!talk) { $("talk").hidden = true; $("page").hidden = false; }
  }
  async function open(id) {
    if (id.startsWith("chat-")) return resume(+id.slice(5)).catch(failed);
    if (!pages[id]) { place = log.childElementCount ? "talk" : "home"; arrange(); recent(); return; }
    const again = place === id, y = scrollY, box = $("page"), next = el("div", null, el("h2", { textContent: pages[id].label }));
    place = id; arrange(); recent();
    try { await pages[id].draw(next, { api, el, row, empty, button, when, toast, confirm: show, settings, reload: () => open(id) }); }
    catch (e) { next.append(empty(`This page didn't load: ${e.message}`)); }
    if (place !== id) return;                              // the person has moved on
    box.replaceChildren(...next.childNodes);
    if (again) scrollTo(0, y); else { scrollTo(0, 0); box.focus({ preventScroll: true }); }
  }
  function navigation() {
    const own = settings.features.filter(f => f.on && pages[f.name]).map(f => f.name);
    $("pages").replaceChildren(...["memory", ...own, "activity", "settings"].map(id => { const b = button(pages[id].label, () => go(id), ""); b.dataset.page = id; return b; }));
    mark();
  }

  page("chats", "Chats", async box => {
    const search = el("input", { type: "search", placeholder: "Search your chats", "aria-label": "Search your chats" });
    const deleted = el("input", { type: "checkbox" }), rows = el("div", { className: "rows" });
    const load = async () => {
      const list = await api(`/api/chats?q=${encodeURIComponent(search.value)}&deleted=${deleted.checked ? 1 : 0}`);
      const show = c => button("Open", () => go("chat-" + c.id));
      const restore = c => button("Restore", async () => { await api(`/api/chats/${c.id}/restore`, {}); load(); recent(); });
      const remove = c => button("Delete", async () => {
        await api("/api/chats/" + c.id, null, "DELETE"); if (chat === c.id) { chat = null; log.replaceChildren(); }
        load(); recent(); toast("Deleted. You can bring it back under “Deleted ones”.");
      });
      rows.replaceChildren(...list.map(c => row(upper(c.title) || "Untitled", when(c.created), deleted.checked ? restore(c) : [show(c), remove(c)])));
      if (!list.length) rows.append(empty(search.value ? "No chat matches that." : deleted.checked ? "Nothing deleted." : "No chats yet."));
    };
    search.oninput = deleted.onchange = load;
    box.append(el("div", { className: "tools" }, search, el("label", null, deleted, "Deleted ones")), rows); await load();
  });

  page("memory", "Memory", async box => {
    const name = settings.ai_name, rows = el("div", { className: "rows" });
    const search = el("input", { type: "search", placeholder: `Search what ${name} remembers`, "aria-label": "Search memories" });
    let shut = null;                                       // closes the row that is being changed
    const line = m => {
      const here = row(m.text, [when(m.created), m.source].filter(Boolean).join(", "), button("Change", () => { shut?.(); shut = change(m, here); }),
        button("Delete", async () => { await api("/api/memories/" + m.id, null, "DELETE"); here.remove(); if (!rows.childElementCount) load(); toast("Forgotten."); }));
      return here;
    };
    const change = (m, here) => {
      const field = el("textarea", { className: "box", rows: 1 + Math.floor(m.text.length / 60), dir: "auto", value: m.text, "aria-label": "This memory" });
      const back = (now = here) => { (place.isConnected ? place : here).replaceWith(now); now.querySelector("button").focus(); shut = null; };
      const save = async () => {
        const text = field.value.trim(); if (text === m.text) return back();
        if (!text) return toast("It's empty. To remove this memory, press Cancel, then Delete.");
        try { back(line({ ...m, text, ...await api("/api/memories/" + m.id, { text }) })); toast("Changed."); } catch (e) { toast(`Not changed: ${e.message}`); }
      };
      const place = row(field, "", button("Save", save), button("Cancel", () => back()));
      field.onkeydown = e => { if (e.isComposing) return; if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); } else if (e.key === "Escape") { e.stopPropagation(); back(); } };
      here.replaceWith(place); field.focus(); return back;
    };
    const load = async () => {
      const list = await api("/api/memories?q=" + encodeURIComponent(search.value)); shut = null;
      rows.replaceChildren(...list.map(line));
      if (!list.length) rows.append(empty(search.value ? "No memory matches that." : `Nothing yet. Tell ${name} something to keep, like “remember that my exam is on Friday”.`));
    };
    search.oninput = load;
    const all = button("Forget everything", async () => show((await api("/api/memories/forget-all", {})).card), "lit");
    box.append(el("p", { textContent: `Everything ${name} keeps about you. Change or delete any of it, any time.` }), el("div", { className: "tools" }, search, all), rows); await load();
  });

  page("activity", "Activity", async box => {
    const list = await api("/api/audit"), who = { person: "you said yes", auto: "no yes needed" };
    const line = a => row(a.text || a.tool, `${[when(a.time), who[a.approved_by], a.test && "test"].filter(Boolean).join(", ")}. ${a.result || ""}`);
    box.append(el("p", { textContent: `What ${settings.ai_name} did, newest first.` }), list.length ? el("div", { className: "rows" }, list.map(line)) : empty("Nothing yet."));
  });

  page("settings", "Settings", async box => {
    const s = settings; let n = 0;
    const save = async change => { try { settings = await api("/api/settings", change); dress(); navigation(); } catch (e) { toast(`Not saved: ${e.message}`); } };
    const part = (title, ...sets) => box.append(el("section", { className: "part" }, el("h3", { textContent: title }), sets));
    const set = (label, note, control) => {
      const id = "set-" + ++n; if (control.matches("input, select")) control.id = id; else control.setAttribute("aria-label", label);
      return el("div", { className: "set" }, el("label", { htmlFor: id }, label, note ? el("small", { textContent: note }) : null), control);
    };
    const text = (key, label, note) => {
      const box = el("input", { type: "text", value: s[key] ?? "", maxLength: 120 });
      box.onchange = () => { if (box.value.trim()) save({ [key]: box.value.trim() }); else box.value = settings[key]; };
      return set(label, note, box);
    };
    const choice = (key, label, note, options) => {
      const box = el("div", { className: "choice", role: "group" });
      box.append(...options.map(([value, name]) => {
        const b = button(name, async () => { await save({ [key]: value }); for (const x of box.children) x.setAttribute("aria-pressed", x === b); }, "");
        b.setAttribute("aria-pressed", s[key] === value); return b;
      }));
      return set(label, note, box);
    };
    const flip = (label, note, on, change) => { const c = el("input", { type: "checkbox", className: "switch", checked: !!on }); c.onchange = () => change(c.checked); return set(label, note, c); };
    const extra = {                                        // settings of your own, which the server sends in "more"
      text: f => text(f.key, f.label, f.note),
      switch: f => flip(f.label, f.note, s[f.key], on => save({ [f.key]: on })),
      choice: f => choice(f.key, f.label, f.note, f.options),
      number: f => {
        const box = el("input", { type: "number", value: s[f.key], min: f.min ?? 0, max: f.max ?? 1e6, step: f.step ?? 1 });
        box.onchange = () => { if (box.reportValidity()) save({ [f.key]: +box.value }); }; return set(f.label, f.note, box);
      },
      button: f => set(f.label, f.note, button(f.button, () => api(f.post, {}).then(r => toast(r.result || "Done.")).catch(failed), "lit")),
      info: f => set(f.label, f.note, el("output", { textContent: f.value })),
    };

    part("Names and manner", text("ai_name", "Its name", "A new name also cuts a new orb."), text("user_name", "What it calls you"),
      text("personality", "How it should be"), text("languages", "Languages"),
      choice("reply_length", "Length of answers", "", [["short", "Short"], ["normal", "Normal"], ["detailed", "Detailed"]]));

    const own = el("input", { type: "color", "aria-label": "Your own colour" }), colours = el("div", { className: "colours", role: "group" });
    const chosen = () => { own.value = settings.accent; for (const b of colours.querySelectorAll("button")) b.setAttribute("aria-pressed", b.title === settings.accent); };
    colours.append(...["#35b6ff", "#7c8cff", "#c77dff", "#ff5c8a", "#ff7a2f", "#ffc531", "#3ddc97", "#ffffff"].map(c => {
      const b = button("", async () => { await save({ accent: c }); chosen(); }, "");
      b.title = c; b.setAttribute("aria-label", "Colour " + c); b.style.setProperty("--c", c); return b;
    }), own);
    own.oninput = () => { settings.accent = own.value; dress(); }; own.onchange = async () => { await save({ accent: own.value }); chosen(); }; chosen();
    const levels = [[1, "Calm"], [2, "Normal"], [3, "Lively"]].slice(0, s.orb_level_max || 3);
    const still = "This computer asks apps to keep still, so the orb stands still. “Always” lets it move here.";
    const picture = button("Save picture", async () => {
      const link = el("a", { href: URL.createObjectURL(await orb.picture(1600)), download: s.ai_name + " orb.png" });
      link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 9000);
    }, "lit");
    part("Look", set("Colour", "", colours),
      choice("theme", "Background", "Automatic follows this computer.", [["dark", "Dark"], ["light", "Light"], ["auto", "Automatic"]]),
      levels.length > 1 && choice("orb_level", "Orb", "", levels),
      choice("motion", "Movement", keepStill.matches ? still : "Automatic follows this computer.", [["auto", "Automatic"], ["on", "Always"], ["off", "Never"]]),
      set("A picture of your orb", "No other name has the same one.", picture));

    const without = (name, on) => settings.features.filter(f => f.name === name ? !on : !f.on).map(f => f.name);
    if (s.features.length) part("Features", s.features.map(f => flip(f.label || upper(f.name), f.description, f.on, on => save({ features_off: without(f.name, on) }))));
    if (s.senses?.length) part("Senses", s.senses.map(x => flip(x.label || upper(x.name), x.note, x.on, on => save({ senses: { [x.name]: on } }))));
    for (const group of s.more || []) part(group.title, group.fields.map(f => extra[f.kind]?.(f)));
    part("On and off", set("Close " + s.ai_name, s.start_command ? "To start it again: " + s.start_command : "", button("Close", () => api("/api/quit", {}).catch(failed), "lit")));

    const numbers = el("pre"), loud = el("input", { type: "range", min: 0, max: 1, step: .05, value: 0, "aria-label": "Pretend loudness" });
    let shown = false;
    const timer = setInterval(() => {                      // the orb's own numbers, four times a second, while this page is open
      if (!numbers.isConnected) { if (shown) clearInterval(timer); return; }
      shown = true; if (+loud.value) orb.loudness(+loud.value);
      numbers.textContent = Object.entries(orb.stats()).map(([k, v]) => `${k}: ${v}`).join("\n");
    }, 250);
    const states = Object.keys(WORDS).map(x => button(WORDS[x], () => feel(x), "lit"));
    box.append(el("details", { className: "part" }, el("summary", { textContent: "Test the orb" }), el("div", { id: "orb-test" }, states, el("label", null, "Loudness ", loud), numbers)));
  });

  // ---------- home ----------
  function hello() {
    const s = settings, hour = new Date().getHours(), title = $("hello"), more = $("hello-more");
    if (s.first_run_done && !previewing) {
      title.textContent = hour < 5 ? `Still up, ${s.user_name}?` : `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${s.user_name}`;
      more.hidden = true; return;
    }
    let name = s.ai_name;
    if (previewing) {                                      // here the name can be typed over, to look at other orbs
      const change = async () => { settings = await api("/api/settings", { ai_name: name.value.trim() || "Ada" }); dress(); };
      name = el("input", { value: s.ai_name, "aria-label": "Its name", maxLength: 24, spellcheck: false });
      name.oninput = () => { clearTimeout(hello.timer); hello.timer = setTimeout(change, 180); };
      name.onkeydown = e => { if (e.key === "Enter") name.blur(); };
    }
    title.replaceChildren(`Hi ${s.user_name}, I'm `, name, "."); more.hidden = false;
    more.textContent = previewing ? "Type another name: every name gives a different orb. This is a preview, so the answers are made up."
      : s.leaves ? `I run on this computer. What can leave it: ${s.leaves}.` : "I run on this computer only. Nothing you say leaves it.";
  }
  async function ideas() {
    const { examples = [], problems = [] } = await api("/api/firstrun").catch(() => ({})), know = $("know");
    const pick = text => { if (previewing) return say(text); input.value = text; input.focus(); };
    $("ideas").replaceChildren(...examples.slice(0, 3).map(text => button(upper(text), () => pick(text), "")));
    know.hidden = settings.first_run_done || !problems.length; if (know.hidden) return;
    const line = p => el("li", null, el("b", { textContent: p.text }), p.fix || null);
    const seen = button("Got it", async () => { settings = await api("/api/settings", { first_run_done: true }); know.hidden = true; hello(); }, "lit");
    const title = problems.length === 1 ? "One thing to know" : problems.length + " things to know";
    know.replaceChildren(el("details", null, el("summary", { textContent: title }), el("ul", null, problems.map(line)), seen));
  }

  // ---------- the live line from the server ----------
  const asked = {}, loaded = new Set();
  const on = (type, f) => (asked[type] = asked[type] || []).push(f);
  function hear({ type, data = {} }) {
    if (type === "hello") back();
    else if (type === "orb.state") feel(data.state);
    else if (type === "voice.level") orb?.loudness(data.level);
    else if (type === "settings.changed") load();
    else if (type === "confirm.ask") show(data);
    else if (type === "confirm.done") { if (card?.card_id === data.card_id) hide(); }
    else if (type === "power.battery") orb?.battery(data.on_battery);
    else if (type === "chat.changed") { if (!running && (data.chat_id === chat || place === "home")) resume(data.chat_id); else recent(); }
    else if (type === "alert") toast(data.text);
    for (const f of asked[type] || []) f(data);
  }
  async function back() {                                  // the line is up: at the start, and again after every restart of the server
    clearTimeout(gone.timer); if (!back.before) { back.before = true; return; }
    const build = settings.build; await load().catch(() => {});
    if (settings.build !== build) return location.reload();                                          // a newer page is there
    if (online) return;
    online = true; feel("idle"); hello(); toast(settings.ai_name + " is back.");
  }
  function gone() {
    clearTimeout(gone.timer); gone.timer = setTimeout(() => {
      if (!online) return; online = false; hide(); feel("off");
      const how = settings.start_command ? `Start it with ${settings.start_command}` : "Start it again";
      const text = `${settings.ai_name} isn't running. ${how}, and this page wakes up by itself.`;
      $("hello-more").hidden = false; $("hello-more").textContent = text; if (place !== "home") toast(text);
    }, 1500);
  }
  function listen() {
    if (previewing) return Preview.events(hear);
    const line = new EventSource("/events"); line.onmessage = m => hear(JSON.parse(m.data));
    line.onerror = () => { gone(); if (line.readyState === EventSource.CLOSED) setTimeout(listen, 3000); };
  }
  async function load() {
    settings = await api("/api/settings"); settings.features = settings.features || [];
    const fetchPage = src => new Promise(done => { loaded.add(src); document.head.append(el("script", { src, onload: done, onerror: done })); });
    await Promise.all(settings.features.filter(f => f.on && f.page && !loaded.has(f.page)).map(f => fetchPage(f.page)));
    dress(); navigation();
  }

  // ---------- hands ----------
  const grow = () => { if (!CSS.supports("field-sizing", "content")) { input.style.height = "auto"; input.style.height = input.scrollHeight + "px"; } };
  const pressed = (b, on) => b.setAttribute("aria-pressed", on);
  input.oninput = grow;
  input.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("ask").requestSubmit(); } };
  $("ask").onsubmit = e => { e.preventDefault(); const text = input.value; if (!running) { input.value = ""; grow(); } say(text); };
  $("send").onclick = e => { if (running) { e.preventDefault(); running.abort(); } };
  $("deep").onclick = () => pressed($("deep"), $("deep").getAttribute("aria-pressed") !== "true");
  $("mic").onclick = () => api("/api/f/voice/toggle", {}).then(r => pressed($("mic"), !!r.on)).catch(e => toast(`The microphone didn't start: ${e.message}`));
  $("new").onclick = fresh; $("stop").onclick = stopAll; $("menu").onclick = () => menu(!document.body.classList.contains("open"));
  $("cancel").onclick = () => answer(false); $("allow").onclick = () => answer(true); $("card").oncancel = e => { e.preventDefault(); answer(false); };
  addEventListener("keydown", e => {
    if (e.ctrlKey && e.shiftKey && e.code === "KeyK") { e.preventDefault(); stopAll(); }
    else if (e.ctrlKey && e.key === "/") { e.preventDefault(); if ($("talk").hidden) { place = log.childElementCount ? "talk" : "home"; arrange(); recent(); } input.focus(); }
    else if (e.key === "Escape" && !$("card").open) { if (running) running.abort(); else menu(false); }
  });
  addEventListener("hashchange", () => open(location.hash.slice(1)));
  addEventListener("resize", lamp); addEventListener("scroll", () => { if (place === "home") lamp(); }, { passive: true });
  daylight.addEventListener("change", () => { if (settings) dress(); });

  addEventListener("DOMContentLoaded", async () => {
    try { await load(); } catch (e) {
      root.dataset.motion = "auto"; $("hello").textContent = "This page can't reach its server."; $("hello-more").hidden = false; $("hello-more").textContent = e.message; return;
    }
    hello(); feel("idle"); listen(); recent(); await ideas(); lamp();
    if (location.hash) open(location.hash.slice(1)); else ready();
    show((await api("/api/confirm").catch(() => []))[0]);
  });
  return { page, on, say, feel, orb: () => orb };
})();
