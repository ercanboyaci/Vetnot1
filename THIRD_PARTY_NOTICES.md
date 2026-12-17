# Third-Party Notices & Architectural Attributions

## 1. doorlessai/stickman-video-director (MIT License)

VetShort Lab adapts selected architectural patterns from **Code Engine (Engine B)** of `doorlessai/stickman-video-director` (https://github.com/doorlessai/stickman-video-director), specifically:
- Deterministic canonical JSON serialization (`canonical-json.mjs` pattern)
- Per-scene structured JSON plan separation (`b8_scene.py` / scene directive contract)
- Scene-level approval isolation & preflight quality control gates
- Ratio-aware 9:16 portrait caption & camera framing discipline

**Strict Boundary**: VetShort Lab does **not** use Stickman character art, Stickman visual identity, Model Engine A workflows, or any paid external video/image generation APIs. All character artwork, rigs, environments, and UI are authored from scratch for VetShort Lab.

Original License Text:

```text
MIT License

Copyright (c) 2026 Stickman Video Director contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. blader/humanizer (MIT License)

VetShort Lab adapts editing methodology and prose-review patterns from `blader/humanizer` (https://github.com/blader/humanizer) into an original Turkish spoken-word storytelling engine (`Turkish Humanizer Engine`), adding veterinary terminology adaptation, scientific meaning locks, and voiceover optimization.

**Strict Boundary**: VetShort Lab does **not** apply English rules verbatim to Turkish, does **not** use any external Humanizer service, and runs exclusively on VetShort Lab's local Turkish rule engine plus free-tier Gemini models.

Original License Text:

```text
MIT License

Copyright (c) 2025 Siqi Chen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

