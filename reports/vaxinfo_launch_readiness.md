# VaxInfo launch-readiness check

## Active data and models

- Active dataset: `data/authoritative/VaxInfo_Dataset/`
- Medical knowledge topics: 26
- Medical knowledge records used by retrieval: 82
- Trained artifacts: `models/vaxinfo/`
- Legacy external data and model artifacts: moved under `data/archive/` and `models/archive/`; they are not used by the VaxInfo question-answering provider.

## Answering and XAI behavior

- The question flow routes the question to a vaccine and topic when possible.
- The answer is retrieved from the approved medical knowledge CSVs.
- The response includes an explanation, detected topic/vaccine, and source URLs.
- If an LLM key is configured, it rewrites only the bounded approved context in the requested language.
- If the LLM is unavailable, the local source-grounded answerer responds instead.
- `Nta makuru mfiteho.` is returned for the canonical unknown-information response and is never left blank.
- Questions outside the approved evidence return a safe limitation and recommend a qualified health professional.

## Tests completed

- VaxInfo QA matrix: **29 passed**. This covers every one of the 26 medical topics, the TT Kinyarwanda example, English output, unknown-information refusal, and an out-of-scope safe fallback.
- Backend targeted guest/owner question tests: **2 passed**.
- Full backend suite: **362 passed**; 3 unrelated baseline failures remain in the existing fact-check fixture/OpenAPI registry.
- Mobile contract suite: **99 passed**, including authoritative knowledge endpoint and mobile XAI source rendering.
- Expo Android JavaScript export: **passed** with `--no-bytecode --max-workers 1`, producing `.tmp/mobile-export-no-hermes/_expo/static/js/android/AppEntry-586484dd73521814d0a15354abccddc5.js`. The host's Hermes compiler separately failed with a native out-of-memory error, so this was validated as a Metro/Android bundle rather than a Hermes bytecode build.
- Frontend production build: **passed**, 50 routes generated.

## Safety boundary

This is a source-grounded information and routing system. It is not a diagnostic system, does not prescribe treatment, and cannot truthfully guarantee an answer to every future medical question. Uncovered questions are explicitly surfaced as limitations instead of being fabricated.
