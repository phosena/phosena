# Make it yours: naming, teaching and training

The person names their AI in stage 1. This file is about what comes after: teaching it who they are and how they work, and, if their computer can, training a small model of their own. Go up the levels in order. Most people are happy at level 2; only go to level 3 when the earlier levels can't fix what they want.

| Level | What changes | Needs | Undo |
|---|---|---|---|
| 0. Name and persona | its name, how it speaks, reply length, languages | nothing | change it in Settings |
| 1. Memory and knowledge | what it knows about them and their files | the embedding model | delete in the memory page |
| 2. Examples and tool hints | how it handles their real requests | a few days of use | remove the examples |
| 3. A model of its own | the fast model itself, trained on their approved data | a capable graphics card or Apple Silicon, see section 4 | switch back to the base model |

## 1. Level 0: name and persona

- The name, what it calls the person, personality, reply length and languages live in Settings and go into the system prompt. A change takes effect on the next message, with no restart (test this).
- Keep the persona short: five to ten lines. Long personas make small models slower and less obedient.
- The AI introduces itself by its name and never claims to be a famous assistant or a person.

## 2. Level 1: memory and knowledge

- **Memory you can see** (`features/01-conversation-memory.md`): facts about the person, saved only when they say so or approve a suggestion, all visible and deletable.
- **Knowledge folders** (`features/03-knowledge-study.md`): the person points it at folders of notes, documents or code; it indexes them locally and answers with sources.
- This is "teaching by giving it things". It changes no model, needs no training, and is the right fix for "it doesn't know about my work".

## 3. Level 2: examples and tool hints

When it picks the wrong tool or answers in the wrong way for this person:

1. Turn on the **real-use log** (opt-in, `features/13-self-improvement.md`) and the thumbs up/down.
2. Run the **tool-training drill**: the person says, in their own words, how they'd ask for each tool. Keep real phrasings only.
3. Improve the **tool descriptions** and add 1 or 2 of their real phrasings as examples in each.
4. Keep a small set of approved example exchanges and add the closest two to the prompt when a request looks like them.
5. Re-run the evaluation set (`docs/05-quality.md` section 4). Keep a change only if the score goes up.

This fixes most "it doesn't do it my way" problems in an evening, and nothing has to be trained.

## 4. Level 3: training a model of its own

Train only when levels 0 to 2 are done and the evaluation set still shows a gap. Tell the person honestly what it costs: hours of the computer's time, and their data must be collected and checked first.

### What the hardware allows

| The machine | What to train | Tool |
|---|---|---|
| No NVIDIA card, not Apple Silicon | don't train locally. Stay at level 2, or rent a cloud GPU only if the person asks (it costs money, and the data leaves the computer: say both) | none |
| Apple Silicon, 16 GB+ | LoRA on a 0.5 to 4B model | MLX LM (https://github.com/ml-explore/mlx-lm), `mlx_lm.lora` |
| NVIDIA, 6 to 8 GB | QLoRA on a 0.5 to 1.5B model; a 3 to 4B model only with short examples (512 to 1024 tokens) | Unsloth (https://github.com/unslothai/unsloth) or TRL (https://github.com/huggingface/trl) |
| NVIDIA, 10 to 16 GB | QLoRA up to about 4B comfortably, 7 to 9B with short examples | the same |
| NVIDIA, 24 GB+ | QLoRA up to about 14B | the same |

Check that the base model is supported by the training tool first. Keep the base model's own chat format (its template) the same from training to running, or the model will answer badly.

### The data

- **Only the person's approved data.** Sources: the tool drill, approved real-use log entries, their before/after pairs (`features/13-self-improvement.md`, "Learn from the person's own work"), and examples the deep model suggests that the person approves.
- **Mask personal data** first (`docs/03-safety.md` section 5). Passwords, keys and other people's private details never go into training data.
- Format: chat-style JSONL, one example per line, `{"messages": [{"role": "system", ...}, {"role": "user", ...}, {"role": "assistant", ...}]}`, including tool calls in the same format the app uses.
- Size: 200 to 2,000 good examples. A hundred careful examples beat thousands of sloppy ones.
- Mix in some general examples (about one in five), or the model forgets how to do ordinary things.
- Split it: 90% to train, 10% held back to test. Never test on what it trained on.

### Training

Starting settings that work for most first runs: LoRA rank 16, alpha 16, learning rate 2e-4, 1 to 3 epochs, the longest example length the card allows. Save the run's settings next to the result.

- Run training only with the person's OK, plugged in, and preferably overnight. Training uses the whole graphics card, so the 70% budget can't hold: pause or unload the AI's own models first, stop if a full-screen app starts, and never touch other programs' models (`AGENTS.md` rule 11).
- Show progress (step, loss) in the app and in a log.

### Turning it into a model the AI can use

1. Merge the adapter into the base model, then convert it to GGUF. Unsloth can save GGUF directly; otherwise use llama.cpp's `convert_hf_to_gguf.py` (https://github.com/ggml-org/llama.cpp) and quantise (Q4_K_M is a good start).
2. Write an Ollama Modelfile with `FROM ./<file>.gguf` and the same chat template and stop words as the base model, then `ollama create <name>-own -f Modelfile`.
3. Test it with the held-back data and the full evaluation set, side by side with the base model.
4. **Keep it only if it scores at least as well as the base model overall and better where it was meant to improve.** Otherwise keep the base model and say why.
5. Switching models is a Settings choice with the old model kept, so going back is one click.

### Rules

- Never train away the safety rules. Don't use "uncensoring" or abliteration methods: the safety gate in code stays, but a model trained to ignore refusals becomes easier to misuse through web pages and files.
- Never train on content from others (chats, mail, pages) without the person's clear choice, and never on anything marked `test`.
- Record every trained model in `BUILD_STATE.md`: base model, data size, settings, scores, date.
- **Done when:** a test run trains, converts, loads in Ollama, answers in the app, and its scores are shown next to the base model's.

## 5. Coming back to it

Every few weeks, the AI can suggest (never do by itself) a check: the evaluation score this month against last month, the three most common mistakes from the log, and whether new examples are worth adding. The person decides.
