# Magpie Provider Plugin iOS Compatibility

This matrix covers every provider-bearing entry in registry.json of github.com/magpie-community/plugins (66 packages in the inspected catalog). Names and provider IDs come from each entry's name and providers fields. Feasibility is relative to the proposed MinisRoot JSC host after its common fetch/streaming, crypto, prompts, and provider adapter exist; it does not mean the feature is already implemented.

- **Works**: feasible with that baseline and no package-specific native API.
- **Needs shim**: feasible after adding the named host capability; optional desktop/CLI methods may be hidden.
- **Impossible**: the package's essential execution/auth path depends on a desktop process, local service, or protocol not available to an iOS app under this design.

| Catalog name | Provider ID(s) | iOS feasibility |
| --- | --- | --- |
| ElevenLabs | elevenlabs | **Needs shim** — TTS/audio-speech adapter; not a chat LLMProvider surface. |
| Vercel v0 | v0 | **Works** — normal API-key/HTTP provider path. |
| Gumloop | gumloop | **Works** — API key/user ID form and HTTP; usage can be a later meter adapter. |
| InferYard | inferyard | **Impossible** — discovers local/tunneled services through InferYard Studio's local MCP server and desktop config file. |
| Agnes AI | agnes, agnes-cn | **Needs shim** — native browser/callback flow for international account; retain agnes-cn API-key flow and hide desktop browser discovery. |
| AtomCode | atomcode | **Needs shim** — external-browser OAuth/callback; hide the optional local AtomCode CLI method. |
| GitHub Copilot | github-copilot | **Needs shim** — device authorization, polling, secure token storage, and streamed transport. |
| JoyCode | joycode | **Needs shim** — external browser sign-in and callback/polling. |
| 豆包工作 | doubao-work | **Impossible** — plugin drives the Doubao Work desktop app; no supported model API for an iOS client. |
| Gemini 网页版 | gemini-web | **Needs shim** — guest web transport may work; signed-in local/external CDP browser automation is unavailable and must be hidden. |
| Gemini Decision | gemini-decision | **Works** — direct Google API/project credential and HTTP path. |
| Google AI Ultra (OpenCode) | google-ai-plan | **Impossible** — requires local OpenCode CLI, ACP worker processes, and local credential-profile files. |
| Kimi Work | kimi-work | **Impossible** — imports/signs in through the local Kimi Work desktop app; no independent iOS sign-in path in the plugin. |
| OpenCode Zen Free | opencode-zen-free | **Needs shim** — node:crypto, scoped node:fs, node:os/path, and streaming fetch; P1/P2 reference package. |
| ZCode | zcode | **Needs shim** — crypto and scoped fs/os/path; hide child_process/createRequire-based ZCode app sign-in, keep API-key method. |
| Qoder · 千问办公 | qoder, qoder-cn, qoder-team, qwenwork, qwenwork-enterprise | **Needs shim** — crypto, fs/promises, path/url, browser/loopback and fetch; hide CLI/desktop credential discovery. |
| Devin | devin | **Needs shim** — browser/prompt sign-in; hide optional devin CLI credential import. |
| Zed | zed | **Needs shim** — account OAuth/browser callback and per-request headers. |
| Factory | factory | **Needs shim** — browser/device authorization and token refresh. |
| Grok | grok | **Impossible** — every shipped sign-in path requires Grok Build CLI execution or importing its/CPA's local credential file; no independent token-entry method is exposed. |
| Command Code | commandcode-plan | **Needs shim** — browser/device sign-in and per-request session headers. |
| Xiaomi MiMo | mimo-app | **Needs shim** — account authorization and any required voice-model adapter; do not assume chat-only metadata covers voice. |
| Cursor | cursor | **Needs shim** — specialized node:http2/stream facade plus browser/API-key auth; hide desktop/CLI and Bun SQLite session-import paths. |
| Kiro | kiro | **Needs shim** — node:http callback, crypto and scoped fs; keep browser/device/API-key methods, hide child_process/Bun SQLite local-account import. |
| MiniMax Code | minimax-code, minimax-code-global | **Needs shim** — device sign-in, crypto, scoped fs/path and streaming fetch. |
| MiniMax Design | minimax-design, minimax-design-global | **Needs shim** — token prompt and media model adapter; hide local desktop credential reuse. |
| Warp | warp | **Needs shim** — retain the pasted refresh-token method with Keychain storage; add crypto and bounded HTTP/2 protobuf/SSE transport support, and hide local Warp app credential discovery. Top-level Node imports also need safe stubs or pruning for the unused desktop path. |
| WorkBuddy | workbuddy, workbuddy-ai | **Needs shim** — crypto, scoped fs, os/path, zlib and browser auth; hide desktop credential import. |
| Cline | cline | **Needs shim** — device authorization, polling, and streamed HTTP. |
| Trae | trae-cn, trae-global | **Needs shim** — loopback HTTP/browser auth, crypto/key operations, and scoped fs. |
| Open Design | opendesign | **Needs shim** — device/browser sign-in and native image/video model adapter. |
| CatPaw | catpaw | **Needs shim** — browser sign-in and event-stream transport; hide desktop-client credential reads. |
| Loomy | loomy | **Needs shim** — native SMS/password/JSON-import forms and account HTTP; keep pasted-secret flow in Keychain. |
| Nous Portal (OAuth) | nous-portal | **Needs shim** — device authorization, browser opening, and callback/polling. |
| OMP Pass | omp-pass | **Needs shim** — browser sign-in or key prompt plus its non-OpenAI protocol transport. |
| 商汤小浣熊 | raccoon | **Needs shim** — node:crypto AES, loopback node:http, scoped fs, browser callback, and native password/token forms; hide desktop method. |
| SenseNova | sensenova-token-plan | **Needs shim** — browser/account forms, token-key handling, and usage meter adapter. |
| 书生·端砚 | intern-inkstone | **Needs shim** — browser sign-in/API-key forms and account model discovery. |
| AutoClaw | autoclaw, autoclaw-cn | **Needs shim** — external browser, SMS/token forms, and optional QR presentation. |
| CodeArts / OfficeAce | codearts, officeace | **Needs shim** — Huawei browser/loopback OAuth, crypto, and account-meter/check-in adapters. |
| DevEco Code | deveco | **Needs shim** — browser OAuth/token prompt and account model/usage requests; do not read desktop app files. |
| GCP AI | gcp-ai | **Impossible** — plugin depends on gcloud/ADC profiles and local credential files/processes unavailable to the iOS sandbox. |
| Colab | colab | **Impossible** — requires the Colab CLI, ADC profiles, and managing a local tunnel/runtime process. |
| StepCode | stepcode | **Needs shim** — browser account sign-in and polling; hide StepCode desktop-session reuse. |
| Cloudflare Workers AI | cloudflare-workers-ai | **Works** — API-token form and ordinary HTTP/model-list transport. |
| OpenAI Decisions | openai-decisions | **Needs shim** — native Decisions API adapter; it is not ordinary chat/completions output for LLMProvider. |
| Magnific | magnific | **Needs shim** — image/video generation and tool adapter, outside the current chat LLMProvider contract. |
| River | river | **Works** — API-key and standard HTTP/model catalog path. |
| Sakana AI | sakana | **Needs shim** — secure Cookie/JSON credential form and NDJSON-to-SSE stream conversion. |
| SAP AI Core | sap-aicore | **Needs shim** — secure credential-file import into Keychain and deployment-specific model discovery; never expose arbitrary filesystem paths. |
| SubQ | subq | **Works** — API-key form and standard streaming HTTP. |
| OrcaTerm | orcaterm | **Needs shim** — QR display/polling, browser handoff, and account usage adapter. |
| AStudio | astudio | **Needs shim** — browser/token sign-in and usage/check-in; hide desktop credential reuse. |
| Agnes Code | agnes-code, agnes-code-cn | **Needs shim** — browser loopback sign-in and usage/check-in; hide Windows desktop session reads. |
| Tabbit | tabbit | **Impossible** — only imports credentials from the Tabbit Browser installed on the same desktop; no browser automation or independent credential path. |
| MClaw | mclaw | **Needs shim** — browser ticket callback, token refresh, and account usage requests. |
| Antigravity (local agy CLI) | agy-cli | **Impossible** — requests and sign-in are delegated to the agy executable and local account state. |
| Antigravity (agy TUI) | agy-tui | **Impossible** — each request is typed into and streamed from the interactive agy terminal UI. |
| Mistral Vibe | mistral-vibe | **Impossible** — requires installing/running the local vibe-acp process over ACP. |
| BAILU（白鹿） | bailucode | **Works** — API-key form and HTTP; browser-based key retrieval can remain optional. |
| Qwen Token Plan (Cookie) | qwen-token-plan-cookie | **Works** — user-pasted Cookie/API key form and HTTP; store secrets only in Keychain. |
| MoBook | mobook | **Needs shim** — SMS/Cookie forms, account model discovery, and image adapter. |
| 秒悟 Meoo | meoo | **Needs shim** — secure Cookie/token forms and account HTTP; hide Magpie-only browser sign-in. |
| Baidu Comate (文心快码) | comate | **Needs shim** — device auth and license/Cookie forms; hide local Comate-client license reuse. |
| Sub2API Account | sub2api-account | **Works** — account login/refresh form and HTTP quota reads; chat uses the user's existing API key. |
| StepFun Studio | stepfun-studio | **Needs shim** — browser/loopback sign-in and Studio stream adapter; hide local StepCode session reuse. |

## Notes

- Set supported=true only when at least one useful auth and request path is available on iOS; document intentionally hidden methods in reason or an optional-capability list. Set it false when the essential path is impossible.
- “Works” is not an install-time guarantee. The bundler still checks imports and the app verifies every required capability against its bridge ABI.
- Plugins may be unofficial and may send account credentials or prompts to their service endpoints. Compatibility is not an endorsement or security review.

