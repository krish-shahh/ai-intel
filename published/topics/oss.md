---
title: Open Source Software
tags: [topic]
---

Open source software tracks notable open releases in AI: models, agents, and tooling shipped under permissive licenses. This page follows new drops and trending repos.

## Notes

- **2026-12-02 (evening)** [[natolambert]] says Amazon's Ergo could mark a turning point in the US-versus-China open-weight balance if early results hold, and names Nvidia's Nemotron 4 as a possible next release. Opinion; no independent Ergo benchmarks in the record. [X](https://x.com/natolambert/status/2128133023946113459)

- **2026-12-02** [[natolambert]] argues hyperscalers releasing strong open models to support their cloud businesses is the most reasonable path for American open weights, citing Amazon's Ergo. [X](https://x.com/natolambert/status/2127927365929972024)

- **2026-11-17** [[nvidia]]'s interim CEO Colette Kress reaffirmed the company's open-source AI strategy and its plan to acquire Hugging Face after Jensen Huang's exit. [TechCrunch](https://techcrunch.com/2026/11/17/nvidia-says-its-open-source-ai-strategy-remains-intact-after-jensen-huangs-exit/)

- **2026-11-17** `jingyaogong/minimind` trending on GitHub: trains a 64M-parameter LLM from scratch, which the repo says takes about two hours (hardware not stated in the record). [GitHub](https://github.com/jingyaogong/minimind)

- **2026-11-12** [[jensenhuang]]'s exit from [[nvidia]] has put its open-source posture in question, including the $12.9B Hugging Face acquisition, its open-weight models, and its lobbying against restrictions (TechCrunch analysis). Hugging Face's CEO pledged to keep fighting for open-source AI. [TechCrunch](https://techcrunch.com/2026/11/12/jensen-huangs-exit-puts-nvidias-support-for-open-source-in-question/) · [TechCrunch](https://techcrunch.com/2026/11/12/hugging-face-ceo-vows-to-keep-fighting-for-open-source-ai-after-jensen-huangs-exit/)

- **2026-11-06** The agent-skills repo wave kept rolling on GitHub trending: `mattpocock/skills` (Matt Pocock's Claude Code skills from his own `.agents` directory) hit #1 daily trending at +2,070 stars (316k total), alongside `cloudflare/security-audit-skill` (+2,548, Cloudflare's own multi-phase security-audit skill) and `google/skills` (+534, 22.8k total). [mattpocock/skills](https://github.com/mattpocock/skills) (primary) · [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) (primary)

- **2026-10-15/16** GitHub trending still led by `morluto/rea` (AI reverse-engineering agent, first flagged here on Oct 15 after a 41k-star day), now around 270k total stars with roughly 32k more today -- one of the largest single-day jumps seen in these sweeps; independent scrutiny of the project hasn't caught up with the star count yet. Also trending: `K-Dense-AI/scientific-agent-skills` (177 packaged skills + 100+ scientific database lookups for agents, ~50.5k stars), `JuliusBrussee/caveman` (token-reduction skill/proxy for coding agents, continuing its run since July, now ~112.6k stars), `obra/superpowers` (agentic skills framework, ~300k stars), `ruvnet/ruflo` (multi-agent swarm harness), and `xerj-org/xerj` (Elasticsearch-compatible search engine for agents). [morluto/rea](https://github.com/morluto/rea) · [scientific-agent-skills](https://github.com/K-Dense-AI/scientific-agent-skills) · [caveman](https://github.com/JuliusBrussee/caveman)

- **2026-09-27** GitHub trending led by agent tooling: `vectorize-io/hindsight` (agent memory that learns from interaction history, +4,463 stars, biggest gainer), `debpalash/VoiceStudio` (open-source local ElevenLabs alternative, +3,060), `paperclipai/paperclip` (app for managing a fleet of agents at work, +2,527), `dream-num/univer` continuing to trend (+920, up from +255 on Sept 22), and `mvschwarz/openrig` (harness running Claude Code and Codex together, +114). [GitHub Trending](https://github.com/trending?since=daily)

- **2026-09-22** `dream-num/univer` ("Office Harness for AI Agents," unifies spreadsheets, docs, slides, and PDF into one runtime agents can drive) and `superdesigndev/treg` (credential and secrets registry for agent API keys) both surged on GitHub's daily trending page, +255 and +230 stars respectively. [GitHub Trending](https://github.com/trending?since=daily)

- **2026-09-21** `cloudflare/security-audit-skill` kept surging (+2,428 stars today, ~18,000 total), still the biggest single-day gainer on GitHub's daily trending page two days running. Also trending today: `addyosmani/agent-skills` (+736, ~97.7k total) and `trycua/cua` (+1,018, ~25k total), an open-source computer-use agent platform. [GitHub Trending](https://github.com/trending?since=daily)

- **2026-09-08** Tencent's Hunyuan team open-sourced AuK, a 1.5B MIT-licensed zero-shot TTS/speech-editing model, and published Gander, a 9B full-duplex omni-interaction agent for streaming audio, video, and text. [AuK repo](https://github.com/Tencent-Hunyuan/AuK) · [Gander paper](https://arxiv.org/abs/2609.08977)

- **2026-08-17** [[model-releases]] Kimi K3 llama.cpp PR #26185 merged into master Aug 15 by ngxson; hybrid KDA + MLA attention, cross-layer residual attention, MXFP4 quantization verified lossless; token-for-token parity with reference impl confirmed on CPU and GPU [GitHub PR](https://github.com/ggml-org/llama.cpp/pull/26185) (primary)

- **2026-08-15** `cactus-compute/needle` +551 stars today (5,882 total): Needle 2, a 14MB 45M-parameter agentic model for on-device tool calling; runs a full session in 28MB RAM; 500 tok/s on Raspberry Pi 5. [GitHub](https://github.com/cactus-compute/needle)

- **2026-08-15** `MakazhanAlpamys/Soup` v3 trending (+303 stars, 1,459 total): fine-tunes LLMs from a single YAML config using layer streaming; trains an 8B model at 119.6 tok/s in 3.32 GB peak VRAM on a 4GB laptop GPU; supports SFT, DPO, GRPO, KTO plus eval, gating, and export. [GitHub](https://github.com/MakazhanAlpamys/Soup)

- **2026-08-14** `semantica-agi/semantica` trending #1 on GitHub this week (+1,183 stars today, 7,320 total): graph-native infrastructure for context and accountability in AI agent systems; deterministic audit layer with no LLM required for provenance or graph construction; first reached #1 Aug 10, sustained trending through Aug 14; resonates directly after the July-August wave of eval-breach disclosures. [GitHub](https://github.com/semantica-agi/semantica) · [trendshift](https://trendshift.io/repositories/18986)

- **2026-08-14** `cathrynlavery/diagram-design` +4,475 stars today (14.6K total): 29 self-contained HTML+SVG editorial diagram types built for Claude Code, Codex, and Pi; no external dependencies, no Mermaid, no shadows. Strong practitioner signal that AI-native diagram tooling has a real gap. [GitHub](https://github.com/cathrynlavery/diagram-design)

- **2026-08-13** `cactus-compute/needle` Needle2 trending today (+768 stars): 14MB, 45M-parameter agentic model for on-device tool calling and task routing; runs in 28MB RAM; 500 tok/s on Raspberry Pi 5; trades wins with FunctionGemma 270M and Apple FM at 5x-70x smaller. [GitHub](https://github.com/cactus-compute/needle) · [HuggingFace](https://huggingface.co/Cactus-Compute/needle)

- **2026-08-13** `anthropics/skills` trending today (+569 stars): canonical public spec and examples for the Claude Agent Skills system; SKILL.md-based folders Claude loads at inference time; same backend as Skills in Claude Code and Cowork. [GitHub](https://github.com/anthropics/skills)

- **2026-08-10** Meta Muse Glimmer 30B released on Hugging Face under Apache 2.0: 30B open-weight model distilled from Muse Spark 1.2, targeted at local agent workflows, single consumer GPU. [Hugging Face](https://huggingface.co/meta-models/Muse-Glimmer-30B) · [Meta AI Research](https://research.meta.ai/blog/introducing-muse-glimmer-open-agentic-model)

- **2026-08-10** `msitarzewski/agency-agents` +1,352 stars today (141k total): shell-script AI agency with specialized expert agent delegation. [GitHub](https://github.com/msitarzewski/agency-agents)

- **2026-08-10** `addyosmani/agent-skills` +659 stars today (85k total): production-grade engineering skills for AI coding agents; patterns for tool use, error handling, and structured output. [GitHub](https://github.com/addyosmani/agent-skills)

- **2026-08-07** `PrimeIntellect-ai/prime-agent` hit +2,271 stars (GitHub trending #1 today): self-improving RLM agent for coding workflows and long-running autonomous tasks; the self-improvement loop is an emerging design pattern alongside the depth-3 subagent nesting now available in Claude Code. [GitHub](https://github.com/PrimeIntellect-ai/prime-agent)

- **2026-08-07** Skills directory convergence: mattpocock/skills (+2,180), addyosmani/agent-skills (+1,131), google/skills (+305), and android/skills (+43) all hit trending simultaneously; multiple orgs publishing versioned skill-pack directories for AI coding agents under the same structural SKILL.md format, suggesting a de facto standard is emerging. [mattpocock/skills](https://github.com/mattpocock/skills) · [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills)

- **2026-08-06** `huangruiteng/loopx` open-sourced this week: lightweight state kernel for long-running AI agent teams -- durable goals, quota-aware auto-wake, executable todos, evidence logs, and verifiable handoffs; agent-agnostic across Claude Code, Codex, and other runners. Two documented continuous trajectories at 220+ and 272+ continuous hours. +854 stars today, 36k total. [GitHub](https://github.com/huangruiteng/loopx)

- **2026-08-04** `lyogavin/airllm` +1,085 stars today: runs 70B models on a single 4GB GPU via progressive layer offloading to system RAM; updated for Llama 3.x and current Mistral formats. Throughput is ~1-2 tokens/sec -- useful when VRAM is the constraint, not speed. [GitHub](https://github.com/lyogavin/airllm)

- **2026-08-04** `antirez/ds4` +384 stars today: C-based local inference engine for DeepSeek V4 Flash and Pro targeting Metal, CUDA, and ROCm with no Python runtime dependency; from Redis creator Salvatore Sanfilippo. [GitHub](https://github.com/antirez/ds4)

- **2026-08-04** `esengine/DeepSeek-Reasonix` +883 stars today: DeepSeek-native terminal coding agent in Go, routes tasks to V4 Flash at $0.14/M; timed with V4 Flash GA. Positioned as a Claude Code or Codex alternative on sub-$0.20/M inference. [GitHub](https://github.com/esengine/DeepSeek-Reasonix)

- **2026-08-03** `NousResearch/hermes-agent` v0.19.1 (released early August) trending with 468 stars today, 224K total; self-improving OSS agent framework that writes reusable skills from completed tasks, persists memory across sessions, and supports 14+ messaging platforms. Nous Research is closing a $75M raise at a $1.5B valuation. [GitHub](https://github.com/NousResearch/hermes-agent) · [TechCrunch](https://techcrunch.com/2026/07/13/hermes-agent-maker-nous-research-in-talks-for-new-funding-at-1-5b-valuation/)

- **2026-08-03** `Panniantong/Agent-Reach` trending with 659 stars today (64K total): zero-API-fee CLI giving agents read/search access to Twitter, Reddit, YouTube, GitHub, Bilibili, and XiaoHongShu with automatic fallback when one path is blocked. [GitHub](https://github.com/Panniantong/Agent-Reach) · [trendshift](https://trendshift.io/repositories/24387)

- **2026-07-30** `different-ai/openwork` trending on GitHub (18k+ total stars): open-source desktop AI agent built on OpenCode, positioned as a Claude Cowork alternative; users supply their own API key (Anthropic, OpenAI, or Ollama); granular folder-level permission controls; no subscription required. [GitHub](https://github.com/different-ai/openwork)

- **2026-07-29** `bradautomates/claude-video` 988 stars today (vs 434 on July 28) -- still accelerating; multimodal Claude pipeline for video frame extraction, audio transcription, and visual analysis. [GitHub](https://github.com/bradautomates/claude-video)

- **2026-07-29** `agentscope-ai/QwenPaw` trending at 769 Python stars today -- local/cloud personal AI assistant with extensible tool capabilities. [GitHub](https://github.com/agentscope-ai/QwenPaw)

- **2026-07-28** `moeru-ai/airi` +796 GitHub stars today: self-hosted AI companion with real-time voice chat, Minecraft and Factorio gameplay, and Web/macOS/Windows support; uses WebGPU/WebAssembly; supports 25+ LLM backends including local Ollama. [GitHub](https://github.com/moeru-ai/airi)

- **2026-07-29** Kimi K3 llama.cpp PR #26185 (opened July 27) now has a working implementation of KDA+MLA hybrid attention, 896-expert latent MoE, and MXFP4 repacking; multiple testers confirmed token-for-token parity with the reference on CPU and CUDA. Awaiting 2 code owner approvals before merge. Workaround: `--cache-reuse 0` for multi-turn coherence. [PR #26185](https://github.com/ggml-org/llama.cpp/pull/26185)

- **2026-07-27** Kimi K3 GGUFs: at least three Q4_K_M quantizations appeared on HuggingFace within hours of the weight drop; llama.cpp cannot use them correctly because Kimi Delta Attention (KDA) is not yet implemented in mainline; vLLM has day-0 KDA support in progress; hardware floor even for quantized is 8+ H100 80GB; first independent hallucination validation not yet started. [llama.cpp #26041](https://github.com/ggml-org/llama.cpp/discussions/26041) · [HuggingFace gtest23](https://huggingface.co/gtest23/K3-Q4-GGUF) · [vLLM](https://vllm.ai/blog/2026-07-22-kimi-k3-preview)

- **2026-07-27** Kimi K3 weights released at midnight UTC under Modified MIT license; vLLM confirmed day-0 support via upstream KDA prefix caching patch contributed by Moonshot; ~594GB MXFP4 download requiring 8+ H100 80GB; community hallucination benchmarking begins. [kimi.com](https://www.kimi.com/blog/kimi-k3) · [vLLM](https://x.com/vllm_project/status/2077840545171538114)

- **2026-07-27** `ComposioHQ/awesome-claude-skills` +440 stars today: curated directory of 1000+ production-ready Claude Skills across workflow categories. [GitHub](https://github.com/ComposioHQ/awesome-claude-skills)

- **2026-07-27** `virgiliojr94/book-to-skill` +417 stars today: converts technical PDFs/EPUBs to Claude Code skills with chapter-level on-demand loading. [GitHub](https://github.com/virgiliojr94/book-to-skill)

- **2026-07-26** `VectifyAI/PageIndex` trending today (34.5K stars, +180 today): vectorless reasoning-based RAG -- retrieves relevant chunks by having a model reason about relevance instead of nearest-neighbor embedding search; eliminates the embedding model dependency and index-rebuild step from a standard RAG pipeline. [GitHub](https://github.com/VectifyAI/PageIndex)

- **2026-07-25** `alibaba/open-code-review` at 1,066 new GitHub stars today: Alibaba's internal code review tool now MIT-licensed and open; hybrid deterministic + LLM-agent architecture, line-level comments, built-in security rules (NPE, thread safety, XSS, SQL injection), OpenAI and Anthropic compatible. [GitHub](https://github.com/alibaba/open-code-review)

- **2026-07-24** `citrolabs/ego-lite` hit #1 on GitHub overall trending (986 stars today on July 25): shared-state browser for humans and AI agents; agents inherit cookies and logins without credential passing; team's own benchmarks show 2.5x faster than Vercel's agent-browser on complex automation tasks; MIT license. [GitHub](https://github.com/citrolabs/ego-lite) · [runtimewire](https://runtimewire.com/article/ego-lite-reaches-github-trending-1-marking-a-surge-in-ai-agent-tool-interest)

- **2026-07-22** `bojieli/ai-agent-book` surged to 4,624 new GitHub stars today, the highest single-day count seen for this repo -- a full-text companion to the Chinese-language "深入理解 AI Agent" book on AI agent engineering. [GitHub](https://github.com/bojieli/ai-agent-book)

- **2026-07-22** `diegosouzapw/OmniRoute` hit 2,034 new stars today (up from 1,343 on July 20) -- multi-provider AI gateway with token optimization. [GitHub](https://github.com/diegosouzapw/OmniRoute)

- **2026-07-22** `tirth8205/code-review-graph` at 1,925 new stars today -- local-first codebase intelligence graph for MCP and CLI. [GitHub](https://github.com/tirth8205/code-review-graph)

- **2026-07-20** `diegosouzapw/OmniRoute` at 1,343 new stars today (20.9K total): MIT-licensed AI gateway routing across 268+ providers and 500+ models with auto-fallback and token optimization. [GitHub](https://github.com/diegosouzapw/OmniRoute)

- **2026-07-20** `tirth8205/code-review-graph` continues surging: 1,876 new stars today vs 663 on July 19, now at 22.5K total. Local-first codebase intelligence graph for MCP and CLI tools. [GitHub](https://github.com/tirth8205/code-review-graph)

- **2026-07-20** `bojieli/ai-agent-book` is the #1 GitHub trending repo today (1,734 new stars): open-source Chinese-language book on AI agent design principles and engineering by Pine AI chief scientist Li Bojie. [GitHub](https://github.com/bojieli/ai-agent-book)

- **2026-07-20** `tirth8205/code-review-graph` at 663 new stars today (up from 355 yesterday): local-first codebase intelligence graph for MCP and CLI tools, building persistent maps of codebases for AI coding agents. [GitHub](https://github.com/tirth8205/code-review-graph)

- **2026-07-20** `jamiepine/voicebox` at 610 new stars today: open-source AI voice studio for cloning, dictation, and creation; TypeScript. [GitHub](https://github.com/jamiepine/voicebox)

- **2026-07-19** `MoonshotAI/kimi-cli` trending (9.4k stars, 65 new today): Kimi's CLI coding agent, riding Kimi K3 launch momentum from July 16. [GitHub](https://github.com/MoonshotAI/kimi-cli)

- **2026-07-19** `tirth8205/code-review-graph` (20k total, 355 new today): local-first code intelligence graph for MCP and CLI with persistent codebase mapping. [GitHub](https://github.com/tirth8205/code-review-graph)

- **2026-07-19** `KnockOutEZ/wigolo` (1.2k total, 203 new today): local-first web search, fetch, crawl, and research for AI coding agents — no API keys or cloud costs. [GitHub](https://github.com/KnockOutEZ/wigolo)

- **2026-07-17** Nutlope/hallmark: biggest GitHub gainer of the day (+1,486 stars, 11.6k total). Anti-AI-slop design skill for Claude Code, Cursor, and Codex, arriving amid the ongoing community debate about agent output quality that emollick's anti-slop post helped ignite. [GitHub](https://github.com/Nutlope/hallmark)

- **2026-07-17** Graphify-Labs/graphify held the Python trending #1 spot again (+1,476 stars, 89k total): converts code folders, databases, and docs into queryable knowledge graphs for AI coding assistants. [GitHub](https://github.com/Graphify-Labs/graphify)

- **2026-07-16** ollama/ollama v0.32.1 released today: Gemma 4 tool calling and multi-turn reasoning improvements, fixed MLX model cache memory leak, interactive agent now receives current working directory as context. Point release stabilizing the v0.32.0 interactive agent that launched July 11. [GitHub](https://github.com/ollama/ollama/releases)

- **2026-07-15** PrismML/Bonsai 27B: a 1-bit/ternary quantized build of Qwen3.6-27B at 3.9 GB that runs locally on smartphones. One of the highest-engagement HN stories of the window (~480 pts). Signals capable reasoning no longer requiring datacenter hardware. [PrismML](https://prismml.com/news/prismml-releases-bonsai-27b) · [HN](https://news.ycombinator.com/item?id=48910545)

- **2026-07-15** comfy-org/ComfyUI v0.28.0: SeedVR2 native image/video upscaling, int4 model support with Turing int8/int4 optimizations, new Save 3D / Save Splat / Save Point Cloud nodes, SaveText and Text Overlay nodes, 4 CVE fixes. [GitHub](https://github.com/comfy-org/ComfyUI/releases)

- **2026-07-14** github/spec-kit — toolkit for Spec-Driven Development; 807 new stars today, a strong debut for a GitHub-owned project aimed at AI coding workflows. [GitHub](https://github.com/github/spec-kit)
- **2026-07-14** cactus-compute/needle — 26M-param edge function-call model (see model-releases); 113 new Python trending stars today. [GitHub](https://github.com/cactus-compute/needle)
- **2026-07-14** Dicklesworthstone/destructive_command_guard +481 stars today (3,200+ total): third consecutive day on GitHub trending for the Rust AI-agent safety hook. [GitHub](https://github.com/Dicklesworthstone/destructive_command_guard)

- **2026-07-13** Dicklesworthstone/destructive_command_guard +1,290 stars today (2,000+ total): continued surge for the Rust Claude Code / shell hook that blocks dangerous commands before execution; SIMD-accelerated, sub-ms latency. [GitHub](https://github.com/Dicklesworthstone/destructive_command_guard)

- **2026-07-12** Dicklesworthstone/destructive_command_guard +444 stars today (Rust): intercepts dangerous git and shell commands before AI agents execute them; picked up traction alongside the GitHub Copilot workflow jailbreak story. [GitHub](https://github.com/Dicklesworthstone/destructive_command_guard)
- **2026-07-12** anthropics/claude-cookbooks +464 stars today: Anthropic's official Jupyter notebook collection for effective Claude usage patterns, trending without a new release. [GitHub](https://github.com/anthropics/claude-cookbooks)
- **2026-07-12** HKUDS/Vibe-Trading +776 stars today: personal AI trading agent framework, highest-momentum AI repo on GitHub daily list today. (Also trended July 2 at +694.) [GitHub](https://github.com/HKUDS/Vibe-Trading)
- **2026-07-12** davila7/claude-code-templates +274 stars today: CLI tool for configuring and monitoring Claude Code instances. [GitHub](https://github.com/davila7/claude-code-templates)

- **2026-07-11** wonderwhy-er/DesktopCommanderMCP — 900 stars today (7.7k total). MCP server that gives Claude terminal control, filesystem search, and diff editing. Top-trending AI repo on GitHub today. [GitHub](https://github.com/wonderwhy-er/DesktopCommanderMCP)
- **2026-07-11** huggingface/speech-to-speech — 187 stars today (6k total). Local voice agent builder using fully open-source models, strong proportional gain for a newer repo. [GitHub](https://github.com/huggingface/speech-to-speech)

- **2026-07-09** Ollama raised a $65M Series B (Theory Ventures led, Benchmark and 8VC joining), reporting 8.9M monthly active developers and 67k+ community integrations. Total funding now $88M; proceeds target cloud compute expansion and hybrid scaling. Founded by Docker Desktop founders Jeffrey Morgan and Michael Chiang. [TechCrunch](https://techcrunch.com/2026/07/09/popular-open-source-ai-developer-tool-ollama-raises-65m-grows-to-nearly-9m-users/) · [TNW](https://thenextweb.com/news/ollama-65m-series-b-theory-ventures-open-models)

- **2026-07-11** google-labs-code/stitch-skills — Google Labs' agent skills library for its Stitch MCP server; includes stitch-design (design-to-code), stitch-loop (multi-page React from one prompt), and a design-md skill. Compatible with Claude Code, Cursor, Gemini CLI, and Antigravity. Companion to the earlier design.md drop. New on trending today. [GitHub](https://github.com/google-labs-code/stitch-skills)
- **2026-07-11** microsoft/agent-governance-toolkit — Microsoft open-sourced a policy enforcement and governance framework for autonomous AI agents targeting the OWASP Agentic Top 10. First day on GitHub trending (+78 stars). [GitHub](https://github.com/microsoft/agent-governance-toolkit)

- **2026-07-09** VoltAgent/awesome-design-md +1,569 stars today: DESIGN.md files that give coding agents enough UI context to generate matching interfaces, inspired by google-labs-code/design.md. [GitHub](https://github.com/VoltAgent/awesome-design-md)
- **2026-07-09** Graphify-Labs/graphify (Python) +856 stars today: turns code, schemas, and docs into a queryable knowledge graph as an agent coding skill. [GitHub](https://github.com/Graphify-Labs/graphify)
- **2026-07-09** iOfficeAI/OfficeCLI +1,717 stars today (11.8k total): Office suite for AI agents to read and automate Word, Excel, and PowerPoint files. [GitHub](https://github.com/iOfficeAI/OfficeCLI)
- **2026-07-09** addyosmani/agent-skills +1,297 stars today (74k total): continued strong run for the production-grade AI coding agent skills framework. [GitHub](https://github.com/addyosmani/agent-skills)
- **2026-07-09** asgeirtj/system_prompts_leaks +1,218 stars today (54k total): community-maintained collection of extracted system prompts from major AI providers. [GitHub](https://github.com/asgeirtj/system_prompts_leaks)
- **2026-07-09** obra/superpowers +1,116 stars today (249k total): agentic skills framework and software development methodology. [GitHub](https://github.com/obra/superpowers)
- **2026-07-09** bradautomates/claude-video +951 stars today (6k total): lets Claude watch and analyze videos by extracting frames and transcripts. [GitHub](https://github.com/bradautomates/claude-video)

- **2026-07-08** MadsLorentzen/ai-job-search +5,071 stars today: Claude Code-based job application framework — fork it, fill in your profile, and let Claude score job listings, tailor your CV, write cover letters, and run interview prep. [GitHub](https://github.com/MadsLorentzen/ai-job-search)

- **2026-07-07** asgeirtj/system_prompts_leaks +1,378 stars today (#1 overall GitHub trending, 51k total): community-maintained collection of extracted system prompts from Claude, GPT, Gemini, Grok, and others — gaining momentum. [GitHub](https://github.com/asgeirtj/system_prompts_leaks)
- **2026-07-07** addyosmani/agent-skills +notable stars today (70k+ total): production-grade AI coding agent skills, continuing strong run. [GitHub](https://github.com/addyosmani/agent-skills)
- **2026-07-07** bradautomates/claude-video +953 stars today: Python framework giving Claude the ability to watch and analyze video content. [GitHub](https://github.com/bradautomates/claude-video)
- **2026-07-07** kyutai-labs/pocket-tts +510 stars today: lightweight TTS optimized for CPU-only inference, from the French lab behind Moshi. [GitHub](https://github.com/kyutai-labs/pocket-tts)

- **2026-07-05** openai/codex-plugin-cc +1,519 stars today: Codex integration plugin for Claude Code enabling cross-tool code review and task delegation. [GitHub](https://github.com/openai/codex-plugin-cc)
- **2026-07-05** Zackriya-Solutions/meetily +1,409 stars today: self-hosted AI meeting assistant using Parakeet/Whisper transcription and Ollama summarization, fully local. [GitHub](https://github.com/Zackriya-Solutions/meetily)
- **2026-07-05** usestrix/strix +1,121 Python stars today (continued trending): open-source AI pentesting tool. [GitHub](https://github.com/usestrix/strix)
- **2026-07-05** asgeirtj/system_prompts_leaks +981 stars today: community-maintained collection of extracted system prompts from major AI platforms. [GitHub](https://github.com/asgeirtj/system_prompts_leaks)
- **2026-07-05** alibaba/page-agent +801 stars today (continued trending): TypeScript in-page GUI agent for natural language web interface control. [GitHub](https://github.com/alibaba/page-agent)

- **2026-07-04** usestrix/strix +1,910 stars today (continued trending); AI pentest tool. [GitHub](https://github.com/usestrix/strix)
- **2026-07-04** mattpocock/skills +1,289 stars today: Matt Pocock's Claude Code skills collection for engineering productivity. [GitHub](https://github.com/mattpocock/skills)
- **2026-07-04** alibaba/page-agent +1,110 stars today: TypeScript in-page GUI agent controlling web interfaces via natural language for agentic browser workflows. [GitHub](https://github.com/alibaba/page-agent)
- **2026-07-04** JuliusBrussee/caveman +1,089 stars today (continued trending). [GitHub](https://github.com/JuliusBrussee/caveman)
- **2026-07-04** openai/codex-plugin-cc +716 stars today: plugin to invoke Codex from inside Claude Code for code review and task delegation. [GitHub](https://github.com/openai/codex-plugin-cc)
- **2026-07-04** ogulcancelik/herdr +706 stars today: terminal-native agent multiplexer for running multiple AI agents concurrently. [GitHub](https://github.com/ogulcancelik/herdr)

- **2026-07-03** JuliusBrussee/caveman +2,851 stars today (#1 overall trending): Claude Code skill — and 30+ other agents — that cuts output tokens ~65% via terse "caveman-speak" rewrites, six compression levels, companion commands for commits and context compression. v1.9.1, 82.5k total stars. [GitHub](https://github.com/JuliusBrussee/caveman)
- **2026-07-03** obra/superpowers +1,205 stars today: structured agentic skills framework with a seven-phase development workflow (design → TDD → subagent execution → peer review); works across Claude Code, Cursor, Copilot, Kimi Code. [GitHub](https://github.com/obra/superpowers)
- **2026-07-03** safishamsi/graphify +937 stars today, v0.9.5 July 2, YC S26: turns any code folder into a queryable knowledge graph (HTML, markdown, JSON outputs) with god-node/surprising-connection detection; supports Claude Code, Cursor, Gemini CLI, 15+ agents. 76.7k total stars. [GitHub](https://github.com/safishamsi/graphify)

- **2026-07-02** msitarzewski/agency-agents +2,114 stars today (continued #1 trending): multi-expert AI agency toolkit, surging again after yesterday's run. [GitHub](https://github.com/msitarzewski/agency-agents)
- **2026-07-02** usestrix/strix +1,211 stars today: AI pen-testing tool trending for a second day. [GitHub](https://github.com/usestrix/strix)
- **2026-07-02** diegosouzapw/OmniRoute +1,010 stars today: free AI gateway, 231+ providers, now passing 9.5K total stars. [GitHub](https://github.com/diegosouzapw/OmniRoute)
- **2026-07-02** HKUDS/Vibe-Trading +694 stars today: personal trading agent. [GitHub](https://github.com/HKUDS/Vibe-Trading)

- **2026-07-01** virgiliojr94/book-to-skill trending today (205 Python stars): turns technical PDFs into Claude Code skills automatically. [GitHub](https://github.com/virgiliojr94/book-to-skill)
- **2026-07-01** langchain-ai/deepagents trending today (103 Python stars): LangChain's batteries-included agent harness. [GitHub](https://github.com/langchain-ai/deepagents)
- **2026-07-01** msitarzewski/agency-agents: 1,791 stars today (up from 1,425 yesterday), still #1 overall GitHub trending. Shell multi-agent system with expert persona specialization. [GitHub](https://github.com/msitarzewski/agency-agents)
- **2026-07-01** xbtlin/ai-berkshire: 969 stars today; Claude Code multi-agent investment research framework, continuing its trending run. [GitHub](https://github.com/xbtlin/ai-berkshire)
- **2026-07-01** browser-use/video-use: 721 stars today; video-editing agents from the browser-use team. [GitHub](https://github.com/browser-use/video-use)
- **2026-07-01** google/agents-cli: 445 stars today; Google's Python CLI for creating and deploying ADK agents on Google Cloud. [GitHub](https://github.com/google/agents-cli)

- **2026-06-30** diegosouzapw/OmniRoute +617 stars today: AI gateway routing across 160+ providers with token-saving compression and multi-model API support. [GitHub](https://github.com/diegosouzapw/OmniRoute)
- **2026-06-30** ogulcancelik/herdr +467 stars today: Rust-based agent multiplexer for terminal environments. [GitHub](https://github.com/ogulcancelik/herdr)
- **2026-06-30** usestrix/strix +395 stars today: open-source AI penetration testing tool for finding and fixing app vulnerabilities, Python. [GitHub](https://github.com/usestrix/strix)
- **2026-06-30** msitarzewski/agency-agents still #1 overall trending +1,425 stars today (up from 1,221 yesterday). [GitHub](https://github.com/msitarzewski/agency-agents)
- **2026-06-30** xbtlin/ai-berkshire surged to +1,386 stars today (#1 Python trending), up from +685 yesterday; Claude Code multi-agent value investing framework. [GitHub](https://github.com/xbtlin/ai-berkshire)
- **2026-06-30** browser-use/video-use +967 stars today; video editing with coding agents from the browser-use team. [GitHub](https://github.com/browser-use/video-use)
- **2026-06-30** topoteretes/cognee +868 stars today (continued multi-day run); open-source AI memory with knowledge graph for agents. [GitHub](https://github.com/topoteretes/cognee)
- **2026-06-30** TauricResearch/TradingAgents +362 stars today; multi-agent LLM financial trading framework in Python. [GitHub](https://github.com/TauricResearch/TradingAgents)

- **2026-06-29** msitarzewski/agency-agents topped GitHub trending overall today (1,221 new stars): Shell-based AI agency framework with specialized expert sub-agents for distinct task domains. [GitHub](https://github.com/msitarzewski/agency-agents)
- **2026-06-29** HKUDS/Vibe-Trading gained 840 stars today: autonomous personal trading agent in Python. [GitHub](https://github.com/HKUDS/Vibe-Trading)
- **2026-06-29** browser-use/video-use trending on GitHub today: edit videos with coding agents. New from the browser-use team that built the browser automation agent. [GitHub](https://github.com/browser-use/video-use)

- **2026-06-28** DeusData/codebase-memory-mcp is today's #1 GitHub trending overall (+2,162 stars, 14K+ total): MCP server that indexes any codebase into a persistent knowledge graph, 99% fewer tokens vs file-by-file, 158 languages, single static binary. Been on trending for 10+ days. [GitHub](https://github.com/DeusData/codebase-memory-mcp)
- **2026-06-28** Panniantong/Agent-Reach +1,145 stars today (continued surge): gives AI agents live read access to Twitter, Reddit, YouTube, and GitHub; topping Python trending. [GitHub](https://github.com/Panniantong/Agent-Reach)
- **2026-06-28** topoteretes/cognee +780 stars today: persistent knowledge-graph memory platform for agents, now with Slack and Google Drive connectors in v1.2.0. [GitHub](https://github.com/topoteretes/cognee)
- **2026-06-28** xbtlin/ai-berkshire +685 stars today: Claude Code multi-agent value-investing framework. [GitHub](https://github.com/xbtlin/ai-berkshire)
- **2026-06-28** anomalyco/opencode trending today: open-source TypeScript coding agent. [GitHub](https://github.com/anomalyco/opencode)
- **2026-06-28** luongnv89/claude-howto +141 stars today: visual Claude Code guide with copy-paste agent templates. [GitHub](https://github.com/luongnv89/claude-howto)
- **2026-06-27** topoteretes/cognee +729 stars today: open-source AI memory platform for agents; persistent knowledge graph + vector search on a single Postgres instance; v1.2.0 preview adds Slack and Google Drive connectors. [GitHub](https://github.com/topoteretes/cognee)
- **2026-06-27** xbtlin/ai-berkshire +686 stars today: Python framework chaining Claude Code agents for multi-angle value-investing research. [GitHub](https://github.com/xbtlin/ai-berkshire)
- **2026-06-27** opendatalab/MinerU +960 stars today: converts PDFs and Office docs to LLM-ready markdown/JSON, targeted at agentic workflows. [GitHub](https://github.com/opendatalab/MinerU)
- **2026-06-27** aws/agent-toolkit-for-aws +243 stars today: AWS-backed collection of MCP servers, skills, and plugins for agents building on AWS infrastructure. [GitHub](https://github.com/aws/agent-toolkit-for-aws)
- **2026-06-26** google-labs-code/design.md #1 GitHub trending overall (+2,319 stars today, 20.6K total): Google Labs' open spec for a DESIGN.md file — YAML frontmatter design tokens plus human-readable rationale, giving any coding agent a persistent brand contract. Ships with a WCAG AA linter. Apache 2.0. [GitHub](https://github.com/google-labs-code/design.md)
- **2026-06-26** Also trending today: Panniantong/Agent-Reach +1,547 stars (gives agents web-scraping eyes: Twitter, Reddit, YouTube, GitHub, Bilibili), calesthio/OpenMontage +1,674 stars (continued surge), xbtlin/ai-berkshire +1,270 stars (Claude Code multi-agent investment research), topoteretes/cognee +755 stars (open-source AI memory platform). [Agent-Reach](https://github.com/Panniantong/Agent-Reach) · [ai-berkshire](https://github.com/xbtlin/ai-berkshire) · [cognee](https://github.com/topoteretes/cognee)

- **2026-06-25** calesthio/OpenMontage +3,719 stars today (continuing surge since June 22 debut): agentic video production system, 12 pipelines, 52 tools, 500+ agent skills. [GitHub](https://github.com/calesthio/OpenMontage)
- **2026-06-25** NousResearch/hermes-agent +1,178 stars today (201K+ total): self-improving agent with persistent memory and skill creation from experience, 22 messaging platforms, 200+ models via OpenRouter. [GitHub](https://github.com/nousresearch/hermes-agent)
- **2026-06-24** NousResearch/hermes-agent +1,174 stars today (201K total): v0.17.0 (June 19) added iMessage via Photon, background subagents, Cursor Composer model routing via xAI Grok; Skills Hub at 90,881 skills. [GitHub](https://github.com/NousResearch/hermes-agent)
- **2026-06-24** google-labs-code/design.md +504 stars today: format spec for giving coding agents a persistent understanding of a project's visual identity via a DESIGN.md file; ships with a CLI validator, Google positioning as candidate industry standard. [GitHub](https://github.com/google-labs-code/design.md)
- **2026-06-24** calesthio/OpenMontage +3,592 stars today (15K+ total): agentic video production system continues to surge two days after launch. [GitHub](https://github.com/calesthio/OpenMontage)
- **2026-06-24** DeusData/codebase-memory-mcp +1,300 stars today (12K+ total): code knowledge graph MCP server keeps trending. [GitHub](https://github.com/DeusData/codebase-memory-mcp)
- **2026-06-24** garrytan/gstack +1,011 stars today (114K+ total): 23 agentic tools mimicking CEO, designer, and manager roles using Claude Code. [GitHub](https://github.com/garrytan/gstack)
- **2026-06-23** garrytan/gstack +573 stars today: 23 specialized agentic tools in a single TypeScript stack, functioning as CEO, Designer, EM, and other roles. [GitHub](https://github.com/garrytan/gstack)
- **2026-06-23** ZhuLinsen/daily_stock_analysis +1,557 stars today: LLM-driven multi-market stock analysis system with real-time news aggregation and automated decision dashboards, Python. [GitHub](https://github.com/ZhuLinsen/daily_stock_analysis)
- **2026-06-23** topoteretes/cognee +688 stars today: open-source AI memory platform for agents using a self-hosted knowledge graph for long-term persistent storage. [GitHub](https://github.com/topoteretes/cognee)
- **2026-06-23** palmier-io/palmier-pro +2,463 stars today (resumed trending from June 20 debut): macOS AI video editor where agents edit directly on the timeline via MCP. [GitHub](https://github.com/palmier-io/palmier-pro)

- **2026-06-22** chopratejas/headroom +2,624 stars today (44k total): still the top Python trending repo; context-compression library claiming 60-95% token reduction for LLM agents. [GitHub](https://github.com/chopratejas/headroom)
- **2026-06-22** NousResearch/hermes-agent +700 stars today (199k total): adaptive agent framework; v0.17.0 shipped June 19 with iMessage support via Photon, a Raft agent network, and desktop improvements. [GitHub](https://github.com/NousResearch/hermes-agent)
- **2026-06-22** calesthio/OpenMontage +987 stars today (8.9k total): open-source agentic video production system, 12 pipelines, 52 tools, 500+ agent skills. [GitHub](https://github.com/calesthio/OpenMontage)
- **2026-06-22** bytedance/deer-flow +442 stars today (72.6k total): long-horizon SuperAgent for research, coding, and creation with sandboxes and memory. [GitHub](https://github.com/bytedance/deer-flow)

- **2026-06-21** NousResearch/hermes-agent added 711 stars today: adaptive agent framework intended to expand capabilities alongside user needs. [GitHub](https://github.com/NousResearch/hermes-agent)
- **2026-06-21** chopratejas/headroom still #1 on GitHub trending, 3,795 new stars today (41K+ total). [GitHub](https://github.com/chopratejas/headroom)
- **2026-06-21** DeusData/codebase-memory-mcp added 1,271 stars today (9.3K total), continuing momentum from its June 18 debut. [GitHub](https://github.com/DeusData/codebase-memory-mcp)
- **2026-06-21** calesthio/OpenMontage added 677 stars today as the agentic video production system keeps trending. [GitHub](https://github.com/calesthio/OpenMontage)

- **2026-06-20** palmier-io/palmier-pro gained +904 stars today (2,513 total): open source macOS video editor (Swift, requires macOS 26/Tahoe) where Claude edits directly on the timeline via MCP — cut clips, reorder, and generate new footage with Seedance/Kling/Nano Banana Pro in-place. YC-backed, free to download. [GitHub](https://github.com/palmier-io/palmier-pro)

- **2026-06-20** chopratejas/headroom added +4,005 stars today, remaining the top Python trending repo for a second day (38K+ total). Context-compression tool for LLM agents. [GitHub](https://github.com/chopratejas/headroom)
- **2026-06-20** google-research/timesfm resurged with +1,510 stars today (24K total): time-series foundation model from Google Research, getting renewed attention from new community integrations. [GitHub](https://github.com/google-research/timesfm)
- **2026-06-20** DeusData/codebase-memory-mcp added +1,058 stars today (8.2K total), continuing momentum from its June 18 debut. [GitHub](https://github.com/DeusData/codebase-memory-mcp)

- **2026-06-19** chopratejas/headroom is #1 on Python GitHub trending (+3,938 stars); compresses tool outputs, logs, and RAG chunks 60-95% before they reach the LLM with no quality loss; ships as a library, proxy, or MCP server. [GitHub](https://github.com/chopratejas/headroom)
- **2026-06-19** calesthio/OpenMontage spiked 738 stars today: open-source agentic video production system, 12 pipelines, 52 tools, 500+ agent skills. [GitHub](https://github.com/calesthio/OpenMontage)
- **2026-06-19** anthropics/financial-services hit 481 stars today: Anthropic's reference implementation for regulated financial services use of Claude. [GitHub](https://github.com/anthropics/financial-services)
- **2026-06-19** withastro/flue at 162 stars today: TypeScript sandbox agent framework for isolated AI agent testing. [GitHub](https://github.com/withastro/flue)

- **2026-06-18** DeusData/codebase-memory-mcp surged 2,308 stars today on GitHub trending (3.4K total): C-based MCP server indexing codebases into a persistent knowledge graph; 158 languages, sub-ms queries, 99% fewer tokens versus file-by-file exploration; backed by a preprint with 83% answer quality across 31 real repos. [GitHub](https://github.com/DeusData/codebase-memory-mcp)
- **2026-06-18** Kilo-Org/kilocode debuted on GitHub trending with 1,339 new stars today: open-source agentic coding agent platform, self-described as the most popular open-source coding agent. [GitHub](https://github.com/Kilo-Org/kilocode)

- **2026-06-17** Panniantong/Agent-Reach hit 2,025 stars today (#1 GitHub trending overall). obra/superpowers added 1,109 stars (224K total). [Agent-Reach](https://github.com/Panniantong/Agent-Reach) · [superpowers](https://github.com/obra/superpowers)

- **2026-06-16** Panniantong/Agent-Reach still on GitHub trending: +1,100 stars today, 30K total. Still the biggest AI mover in the daily list. [GitHub](https://github.com/Panniantong/Agent-Reach)

- **2026-06-15** Panniantong/Agent-Reach hit 1,045 stars on GitHub trending today: free CLI giving any AI agent access to 16 web platforms (Twitter, Reddit, YouTube, GitHub, and more) via one command, no paid API keys required. Works with Claude Code, Cursor, Codex, and others. [GitHub](https://github.com/Panniantong/Agent-Reach)

- **2026-06-14** `LMCache/LMCache` surged 238 stars today: persistent KV cache layer for vLLM and SGLang claiming 6.7x faster TTFT and ~80% higher throughput via cross-query prefix reuse; had an MLSys 2026 invited talk. [GitHub](https://github.com/LMCache/LMCache)

- **2026-06-13** **anthropics/skills** is the top trending Python repo today with +459 stars (150K total). **NVIDIA/SkillSpector** — a security scanner for agent skills — surged +809 stars to 4K total. **browser-use** added +181 to reach 98K total. [GitHub Trending](https://github.com/trending/python?since=daily)

- **2026-06-13** addyosmani/agent-skills hit 2,656 stars in one day on GitHub trending — Addy Osmani's SKILL.md framework for AI coding agents is at 53k+ total stars; provides 20 core skills, 7 slash commands, and 3 specialist agent personas for the full dev lifecycle. [GitHub](https://github.com/addyosmani/agent-skills)
- **2026-06-13** obra/superpowers pulled 1,275 stars today on GitHub trending — Jesse Vincent's TDD-enforced agentic methodology now ships through the Claude plugin marketplace, Codex CLI, Gemini CLI, Cursor, and GitHub Copilot CLI; at 224k+ total stars. [GitHub](https://github.com/obra/superpowers)
- **2026-06-08** OpenClaw v2026.6.5-beta.5 shipped (22:49 UTC), the fifth beta in the current sprint; project now past 210k GitHub stars. [GitHub releases](https://github.com/openclaw/openclaw/releases)
- **2026-06-07** OpenClaw v2026.6.5-beta.2: QQBot strips model reasoning before delivery, MCP handles non-text tool results, Anthropic extended-thinking session recovery, parallel web-search provider bundled, auth profiles in SQLite. Beta.1 shipped June 6 with the same core fixes. [GitHub releases](https://github.com/openclaw/openclaw/releases)
- **2026-06-06** OpenAI released gpt-oss-120b and gpt-oss-20b under Apache 2.0: reasoning models tuned for on-prem and edge deployment, supporting three effort levels (low/medium/high); gpt-oss-120b runs on a single 80GB GPU near o4-mini performance. [openai.com](https://openai.com/index/introducing-gpt-oss/) · [model card](https://openai.com/index/gpt-oss-model-card/)
- **2026-06-06** PewDiePie's Odysseus (MIT, Python/FastAPI/Docker) hit 30K+ GitHub stars in two days: self-hosted AI workspace forked from OpenCode with chat, agents, email, calendar, image gen, and a model cookbook for 270+ models. [github.com](https://github.com/pewdiepie-archdaemon/odysseus)

- **2026-12-07** A viral X thread (1,033 likes, reposted by [[ylecun]]) claims the SAFE AI Act would require federal permission to publish models and impose strict, possibly unending liability on labs and fine-tuners; one author's reading, bill text unseen. [X](https://x.com/JacobRobinsonJD/status/2129760529937846775)

- **2026-12-07** MiniMax has begun restricting model access and will delay open-weight releases until safety evaluations finish, per its new head of AI safety in an SCMP interview as summarized on X; its M4 model still trails US models. Cohere also updated its open-source transcription model and launched a nano version. [X](https://x.com/vince_chow1/status/2129958362255356054) (secondhand) · [TechCrunch](https://techcrunch.com/2026/12/07/cohere-updates-its-open-source-transcription-model-launches-a-nano-version/)

- **2026-12-12** Biztoc (yesterday): a US proposal requiring real-name KYC for users downloading or accessing Chinese open-weight models drew backlash from China's AI sector. Times of India (yesterday): a UK study reportedly found an open-weight model matched a more restricted system in simulated network attacks; excerpt cut off. [Biztoc](https://biztoc.com/x/96770d1cdfa8ea7e) · [Times of India](https://timesofindia.indiatimes.com/technology/aiq/uk-study-finds-open-weight-ai-model-matches-advanced-system-in-simulated-cyber-tests/articleshow/136653042.cms)

- **2026-12-12 (evening)** IEEE Spectrum: a weights-forensics method (PyTorch seed plus GPU thread layout) matched four of six leading Chinese open-weight models to advanced Nvidia chips; researchers say tracking chips needs trade data and satellite monitoring as well. [IEEE Spectrum](https://spectrum.ieee.org/ai-model-forensics-chip-origins)

## Recent

- **2026-12-31 (morning)** ByteDance describes DeerFlow as an open-source framework for long-running agent tasks. [github_trending](<https://github.com/bytedance/deer-flow>)

- **2026-12-26 (morning)** Future AGI lists self-hosted tracing and evaluation for agent applications under Apache 2.0. [github_trending](<https://github.com/future-agi/future-agi>)

- **2026-12-21 (evening)** Earendil launched Pi Roam as an open source operating system for agents. [techcrunch-ai](<https://techcrunch.com/2026/12/21/earendil-releases-pi-roam-an-open-source-agentic-operating-system/>)

- **2026-12-19 (evening)** Nvidia describes PhysicsNeMo as an open-source framework for physics AI models. [github_trending](<https://github.com/NVIDIA/physicsnemo>)

- **2026-12-17 (morning)** Passenger describes its cross-platform C# and .NET editor as open source. [github_trending](<https://github.com/Zaneris/passenger>)

