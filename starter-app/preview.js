"use strict";
/* A pretend server, only for looking at the page before the AI exists (double-click index.html, or add ?preview).
   Everything in here is made up and nothing is saved. The real app never uses it: you may delete this file and its line in index.html. */
const Preview = (() => {
  const q = new URLSearchParams(location.search), now = Date.now() / 1000, wait = ms => new Promise(r => setTimeout(r, ms));
  const colour = /^#?([0-9a-f]{6})$/i.exec(q.get("colour") || ""), send = [];
  const settings = {
    ai_name: (q.get("name") || "Ada").slice(0, 24), user_name: (q.get("you") || "Sam").slice(0, 24), personality: "calm and friendly", languages: "English", reply_length: "short",
    accent: colour ? "#" + colour[1].toLowerCase() : "#35b6ff", theme: ["light", "auto"].includes(q.get("theme")) ? q.get("theme") : "dark", orb_level: +q.get("orb") || 3, motion: ["on", "off"].includes(q.get("motion")) ? q.get("motion") : "auto",
    features: [], first_run_done: true, start_command: "",
    senses: [{ name: "microphone", label: "Microphone", note: "Off until you switch it on", on: false }, { name: "camera", label: "Camera", note: "Off until you switch it on", on: false }], more: [{ title: "This computer", fields: [{ kind: "info", label: "This is a preview", value: "Nothing here is connected or saved" }] }],
  };
  let chats = [{ id: 2, title: "Plan for the science fair", created: now - 86400 }, { id: 1, title: "Explain Newton's second law", created: now - 3 * 86400 }], removed = [], cards = [], next = 3;
  let memories = [{ id: 1, text: "The science fair is on 14 January", created: now - 90000, source: "you said so" }, { id: 2, text: "Studies best in the evening", created: now - 260000, source: "you said so" }];
  const lines = { 1: [["user", "Explain Newton's second law"], ["assistant", "Force is mass times acceleration: **F = ma**. Push twice as hard and it speeds up twice as fast; make it twice as heavy and it speeds up half as fast."]],
    2: [["user", "Plan for the science fair"], ["assistant", "You have three weeks. A plan that fits:\n\n1. **This week:** build the glass box and test the lamp.\n2. **Next week:** measure how long the drops take, three times.\n3. **Last week:** the poster, and one full run in front of a friend."]] };
  const answers = [
    [/photosynth|light|calvin/i, ["reading your notes"], "The light reactions split water and store the energy in ATP and NADPH. The Calvin cycle then spends that energy to turn carbon dioxide into sugar.\n\nYour own line for it: the light reactions fill the batteries, the Calvin cycle empties them.", ["Photosynthesis.md"]],
    [/%|percent|plus|times|\d/i, ["calculating"], "18% of 2,450 plus 375 is **816**.", []],
    [/note|graph/i, ["saving a note"], "Noted: buy graph paper.", []],
  ];
  const card = kind => {
    const c = kind === "message"
      ? { risk: "outward", title: "Send this message?", details: [{ label: "To", value: "Priya" }, { label: "Message", value: `Hi Priya, I'm running ten minutes late. ${settings.user_name}` }], yes: "Send" }
      : { risk: "destructive", title: "Forget everything?", preview: `This deletes all ${memories.length} memories. It can't be undone.`, yes: "Forget everything" };
    Object.assign(c, { card_id: "p" + next++, expires_in: 120 }); c.until = Date.now() + 120000; cards.push(c); return c;
  };
  async function api(path, body, method) {
    await wait(20); const [route, tail = ""] = path.split("?"), id = +(route.match(/\/(\d+)/) || [])[1], find = new URLSearchParams(tail), has = t => t.toLowerCase().includes((find.get("q") || "").toLowerCase());
    if (route === "/api/settings") {
      const { senses = {}, ...rest } = body || {}; Object.assign(settings, rest);
      settings.senses = settings.senses.map(x => ({ ...x, on: senses[x.name] ?? x.on })); return { ...settings };
    }
    if (route === "/api/firstrun") return { problems: [], examples: ["What do my notes say about photosynthesis?", "What's 18% of 2,450 plus 375?", "Tell Priya I'm running ten minutes late"] };
    if (route === "/api/chats") return (find.get("deleted") === "1" ? removed : chats).filter(c => has(c.title));
    if (route.startsWith("/api/chats/")) { if (method === "GET") return (lines[id] || []).map(([role, text]) => ({ role, text })); const from = method === "DELETE" ? chats : removed, c = from.find(x => x.id === id); chats = chats.filter(x => x !== c); removed = removed.filter(x => x !== c); (method === "DELETE" ? removed : chats).unshift(c); return { ok: true }; }
    if (route === "/api/memories") return memories.filter(m => has(m.text));
    if (route === "/api/memories/forget-all") return { card: card() };
    if (route.startsWith("/api/memories/")) { if (body) return { ...Object.assign(memories.find(m => m.id === id), body) }; memories = memories.filter(m => m.id !== id); return { ok: true }; }
    if (route === "/api/confirm") {
      cards = cards.filter(x => x.until > Date.now());                       // a card nobody answered in time is gone, as in the real app
      if (!body) return cards.map(({ until, ...x }) => ({ ...x, expires_in: Math.round((until - Date.now()) / 1000) }));
      const c = cards.find(x => x.card_id === body.card_id); cards = cards.filter(x => x !== c);
      if (!c) return { result: "That card has closed. Nothing was done." };
      if (body.allow && c.risk === "destructive") memories = [];
      return { result: !body.allow ? "Nothing was done." : c.risk === "destructive" ? "All memories are deleted." : "A real one would be sent now." };
    }
    if (route === "/api/audit") return [{ time: now - 90000, text: "Saved a memory", approved_by: "auto", result: "The science fair is on 14 January" }];
    return { ok: true, stopped: 0 };
  }
  async function* chat({ message, chat_id }, signal) {
    const stop = () => { if (signal.aborted) throw new DOMException("", "AbortError"); };
    if (!chat_id) { chat_id = next++; chats.unshift({ id: chat_id, title: message.slice(0, 60), created: Date.now() / 1000 }); lines[chat_id] = []; }
    yield { type: "chat", chat_id }; let steps = [], text = "This is only a preview, so I can't really answer that. When your agent builds me, I will.", sources = [], ask = null;
    if (/forget|delete|tell|send|mail/i.test(message)) { ask = card(/forget|delete/i.test(message) ? "forget" : "message"); text = "That needs your yes first. Nothing has happened yet."; } else for (const [match, s, t, f] of answers) if (match.test(message)) { [steps, text, sources] = [s, t, f]; break; }
    for (const s of steps) { yield { type: "trace", text: s }; await wait(900); stop(); }
    if (ask) yield { type: "card", card: ask };
    for (const part of text.match(/\s*\S+/g)) { await wait(34); stop(); yield { type: "token", text: part }; }
    lines[chat_id].push(["user", message], ["assistant", text]); yield { type: "done", chat_id, reply: text, sources, card: ask };
  }
  return { api, chat, events: f => { send.push(f); f({ type: "hello" }); } };
})();
