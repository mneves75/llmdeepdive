# CLAUDE.md

@AGENTS.md

That import is the canonical guidance for this repo and
covers commands, invariants, the performance gate, Cloudflare rules, the search
metadata contract (structured data, social cards, `llms.txt`), the Signal
Observatory's procedural material contract, the live “View lesson” deployment
canary and the external Kimi K3 in C systems reference.

This file exists only so Claude Code finds it; keep it a pointer, not a copy.

Two sections there are load-bearing and easy to skim past: **Engineering
principles** (no backward compatibility, simplest thing that fully works,
prefer existing deps over hand-rolling) and **External systems reference** (the
sources for Kimi K3 in C, TensorFold, oMLX, and ANEMLL Forge TP2).

Package management (pnpm only) is under **Package management** there.
The rule for adding and pruning tests is under **Verification**.
