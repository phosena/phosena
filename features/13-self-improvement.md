# Getting better over time, and a model of its own

Most people need only the first three. The rest are for people who want to train their own small model. The order to go in, what each kind of hardware can train, and the rules are in `docs/07-make-it-yours.md`.

## Real-use log (opt-in)
- **What:** with the person's OK, it keeps the requests and which tool was right, so later changes can be tested on real use.
- **Build:** log request, chosen tool, result, and the person's thumbs up or down; skip anything marked `test`; mask personal data (`docs/03-safety.md` section 5); delete on request.
- **Done when:** a day of use gives a clean log with no secrets in it.

## Nightly self-grading
- **What:** each night it grades a sample of its own answers and notes patterns (wrong tool, too long, missed facts).
- **Build:** the deep model grades with a fixed rubric; the results feed prompt and tool-description fixes, which go to the person as suggestions.
- **Done when:** the morning report lists the three most common mistakes with examples.

## A frozen yardstick
- **What:** a fixed test set that scores every new model or prompt against the current one, so changes only go in when they're better.
- **Build:** the evaluation set from `docs/05-quality.md` section 4, frozen; a score report comparing old and new.
- **Done when:** a model switch shows both scores side by side.

## Tool-training drill
- **What:** a short drill in chat that collects good examples of "this request uses that tool", for training later.
- **Build:** the AI shows a tool and asks the person how they'd naturally ask for it; it saves real phrasings, not opinions; review before use.
- **Done when:** a 10-minute drill gives 20+ clean examples.

## Mixed-language data (if they speak more than one language)
- **What:** training examples in the way the person really talks (for example two languages mixed in one sentence).
- **Build:** the person writes or approves examples; the model suggests more, and only approved ones are kept. Small models are often weak at mixed languages, so human review is the rule.
- **Done when:** 100 approved examples exist.

## Fine-tune a small model of its own
- **What:** a 0.5 to 4B model fine-tuned on the person's approved data, used as the fast model.
- **Build:**
  - QLoRA with Unsloth (https://github.com/unslothai/unsloth) or TRL (https://github.com/huggingface/trl).
  - Merge the adapter, convert to GGUF with llama.cpp's `convert_hf_to_gguf.py` (https://github.com/ggml-org/llama.cpp), quantise, then load into Ollama with a Modelfile.
  - Hold back a test split, and keep the new model only if it beats the old one on the yardstick.
- **Done when:** a test run trains, converts, loads in Ollama, answers, and scores at least as well as the base model.

## Small expert models
- **What:** the deep model teaches tiny experts, one per skill (maths steps, tool picking), that run very fast.
- **Build:** the deep model makes graded examples per skill; fine-tune a tiny model per skill; route to the expert when the router sees that skill.
- **Done when:** one expert beats the general fast model on its skill's test set.

## Overnight experiments
- **What:** runs training experiments while the person sleeps (different settings), and reports which was best.
- **Build:** a queue of runs with settings; each run's score on the yardstick; a morning table.
- **Done when:** a 3-run sweep gives a table with the winner.

## It writes its own small skills (reviewed)
- **What:** "make a skill that converts my lecture recordings to MP3": it writes a module, tests it, and asks the person to switch it on.
- **Build:** the coding helper (`11-create-and-build.md`) writes the module in the module format (`docs/02-architecture.md` section 4) with tests; it stays off until reviewed.
- **Done when:** a new skill passes its tests and appears in the catalogue after the person's OK.

## Learn from the person's own work
- **What:** learns how the person does a craft (their editing choices, their writing style) and tutors others in it, or coaches the person.
- **Build:** collect the person's before/after pairs with a reason for each; use them as examples, then as training data; it explains choices citing the person's own examples.
- **Done when:** given a new case, it suggests what the person would do and cites two similar past examples.
