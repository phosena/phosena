# Sizing the AI to the machine

Read the JSON from the specs script, pick the tier, then pick the models, voice and orb level from the tables below. When a value is unknown, choose the lower tier. A value up to 1 GB under a boundary counts as meeting it (a "16 GB" laptop reports about 15.7 GB); more than that, use the lower tier.

## 1. Usable memory

- **Graphics memory budget** = 70% of the largest graphics card's memory (`vram_gb`). Windows and the screen take the rest.
- **Apple Silicon** (`unified_memory: true`): RAM and graphics memory are shared, so the budget = 60% of `ram_gb`.
- **RAM rule:** at least 4 GB must stay free for the person, so the CPU-side budget = `ram_gb` - 4 - what their own apps normally use.
- **Integrated graphics only** (`"integrated": true` in the JSON: Intel UHD/Iris, AMD Radeon without dedicated memory): treat as no graphics card. Models run on the CPU.
- **A deep model "part on the card"** fits only if (its size - the graphics budget) is less than the CPU-side budget. Example: a 6.6 GB model with a 4.2 GB card budget needs 2.4 GB of RAM on top of the 4 GB kept free. If it doesn't fit, Deep = the fast model with thinking on, and the code checks free RAM before every deep load.
- **Already below budget:** if `ram_free_gb` is under 4 when you start, plan the fast model and the small embedding model (on the CPU), but load the embedding model only when free RAM allows (the check before every load, section 3); until then memory search matches words. Load nothing else, and tell the person why. If `vram_free_gb` is more than 1 GB below the budget, another program is using the card: see section 3, rule 7.
- **Free RAM in code:** read it with `psutil.virtual_memory().available` (`psutil` works on Windows, macOS and Linux).

## 2. Tiers

| Tier | Machine | Fast model | Deep model | Speed to expect |
|---|---|---|---|---|
| **1 Light** | no graphics card or under 4 GB, 8 to 16 GB RAM | 1 to 4B, Q4, on CPU | none (use the fast one with thinking on) | 5 to 15 words/s |
| **2 Standard** | 4 to 6 GB graphics, 16 GB RAM | 4B, Q4, fully on the card | 8 to 9B, Q4, part on the card, loaded only when needed | 40 to 60 words/s fast, 8 to 15 deep |
| **3 Strong** | 8 to 12 GB graphics, 16 to 32 GB RAM | 4B, Q4 | 8 to 14B, Q4, on the card | 50+ fast, 25 to 40 deep |
| **4 Workstation** | 16 GB+ graphics, 32 GB+ RAM | 4 to 8B | 14 to 32B, or a 30B-class mixture-of-experts model | 60+ fast, 30+ deep |
| **Apple** | M-series, by unified memory: 8 GB = tier 1, 16 to 18 GB = tier 2, 24 to 36 GB = tier 3, 48 GB+ = tier 4 | same as the tier | same as the tier | similar to the tier |

Then **measure**: run 3 test prompts and time them. If the fast model gives fewer than 10 words a second, drop one size. If the deep model takes over 60 s for a normal answer, offer to switch it off or drop a size.

## 3. Choosing the actual models

Models change every month, so check before you download. The kit's requests need Ollama 0.9 or newer (`think`, tool calls, `keep_alive`); the self-check reports the version.

**Whose models are loaded:** at first start, every model in `/api/ps` belongs to another program. From then on, keep two lists in the data folder: models this AI loaded itself, and models it ever found loaded by another program. Only a model that is on the first list and not on the second may be unloaded. If another program's model times out and this AI loads it again, it still counts as theirs.

1. The model must support **tool calling**. In Ollama, `ollama show <model>` must list `tools` under capabilities.
2. Fast and deep models from the **same family** share a tokenizer. The fast one can then be the draft model for the deep one (llama.cpp `-md`), which often gives 1.5 to 2x speed with the same output.
3. Use **Q4_K_M** quantisation (Q5 if there's room). Below Q4, small models get much worse at picking tools.
4. Pick one **context size** (8k to 16k) and use the same number everywhere. In Ollama, a request with a different `num_ctx` reloads the model and costs seconds.
5. Examples that work well (December 2026): `qwen3.5:4b` (fast), `qwen3.5:9b` (deep), `qwen3-embedding:0.6b` (memory search). Check https://ollama.com/library for newer ones of the same size.
6. Only one model on the card at a time on tiers 1 and 2. Keep the fast model loaded, load the deep one when asked, then unload it (`keep_alive`).
7. **A shared runtime.** If `loaded_models` shows models another program loaded, use the same context size for the same model, don't load more onto the card than fits beside them, and never unload a model you didn't load. Ask the person before planning anything that would push their other program's model out. Every request also resets a model's timer: when you use a model another program loaded, send a `keep_alive` no shorter than its remaining time (`expires_at` in `/api/ps`), and never `0`. In code: `keep_alive = max(seconds_left(expires_at), own_default)`, sent as seconds (for example `"1800s"`). A fixed `"15m"` would cut another program's longer timer short.
8. **Thinking models** (Qwen3.5 and others list `thinking` under capabilities) think by default. Send `"think": false` for Fast replies and `true` only for Deep, or the first word takes much longer.

**Embedding model** (for memory and document search): about 0.6B. It runs fine on the CPU but takes about 1.2 GB of RAM when loaded; keep it off the graphics card with `"options": {"num_gpu": 0}`. Without one, memory search falls back to matching words.

**Check free RAM before every load**, not only at plan time: the person's own apps change it all day. If a load would break the 4 GB rule, skip it and fall back (Deep to the fast model, meaning search to word search) and say so.

**Vision model** (only if they chose camera or screen features): tier 2 and below, use OCR plus a very small vision model, or none. Tier 3 and up, a 7 to 8B vision-language model (for example the Qwen-VL family), loaded only when used.

## 4. Hearing and voice

| Tier | Speech to text | Text to speech | Wake word |
|---|---|---|---|
| 1 | faster-whisper `base` or `tiny`, int8, CPU (or whisper.cpp) | Piper or KittenTTS (tiny, CPU) | openWakeWord, CPU |
| 2 | faster-whisper `small`, on the card if there's room, else CPU int8 | Kokoro (82M), CPU or card | openWakeWord |
| 3 to 4 | faster-whisper `large-v3-turbo` on the card | Kokoro | openWakeWord |

- Keep the speech model **warm** (loaded) if they use voice often. A cold start adds seconds to every reply.
- **Python versions:** Kokoro accepts Python 3.10 to 3.12, not newer. On Linux, openWakeWord also needs `tflite-runtime`, which stops at 3.11: give the wake-word worker its own Python 3.11 environment there.
- Train a custom wake word for their AI's name with openWakeWord's training notebook. It takes a few hundred synthetic samples, no recordings needed.
- Repos: https://github.com/SYSTRAN/faster-whisper, https://github.com/ggml-org/whisper.cpp, https://github.com/hexgrad/kokoro, https://github.com/KittenML/KittenTTS, https://github.com/OHF-Voice/piper1-gpl, https://github.com/dscripka/openWakeWord

## 5. Orb level

The orb in `starter-app/` is glass drawn live by the graphics chip. It asks for the graphics built into the processor, so the graphics card stays free for the models. Measured on the Intel UHD graphics of a tier 2 laptop: 120 pictures a second at level 3, under 3 ms each.

| Level | What it does | Choose when |
|---|---|---|
| 1 Calm | stands still; only its light changes with what the AI is doing | "calm" |
| 2 Normal | turns, opens and follows the voice, up to 60 pictures a second | "normal", and the highest level on tier 1 |
| 3 Lively | the same, as fast and as sharp as the screen | "lively" on tier 2 and up |

Put the highest level this machine's tier allows into `orb_level_max` (2 on tier 1, else 3), so Settings offers no more. The orb lowers itself on battery and when drawing takes too long, and it stands still when the computer asks apps to keep still (`docs/04-starter-app.md` section 4).

## 6. Features that need more

| Feature group | Needs |
|---|---|
| Camera: gestures, gaze, "what's this?" | a webcam, tier 2+. Gestures work on CPU (MediaPipe). |
| Screen reading and app control | tier 2+. The vision-based control needs tier 3+ to be pleasant. |
| Research team (several agents) | tier 3+, or tier 2 with patience (runs one agent at a time) |
| Fine-tuning their own small model | an NVIDIA card with 6 GB+, or Apple Silicon with 16 GB+ (`docs/07-make-it-yours.md` section 4) |
| Phone companion | an Android phone, Android Studio to build it; Tailscale on both for use away from home (`docs/06-phone-and-remote.md`) |
| Hardware add-ons | an ESP32-S3 board and a USB cable |
