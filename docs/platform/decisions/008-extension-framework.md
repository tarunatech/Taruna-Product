# ADR 008: Extension & Plugin Framework Architecture

**Date:** 2026-08-20  
**Status:** Accepted  
**Deciders:** Platform Architecture Team

---

## Context
TarunaERP must support modular expansion, internal add-ons, and third-party industry packs (e.g. POS, Healthcare, Discrete Manufacturing) without modifying core platform or sibling module codebases.

---

## Decision
We establish a **Manifest-Driven Extension Framework**:
1. Modules and plugins supply a declarative `manifest.json` declaring routes, permissions, menus, events, settings, migrations, and extension slots.
2. The Platform provides extension registries that ingest manifest capabilities at startup.
3. Plugins follow a formal lifecycle: `install -> activate -> deactivate -> uninstall`.
4. The React frontend provides designated UI `<ExtensionSlot>` mounting points.

---

## Alternatives Considered
- **Direct Source Code Forking / In-tree modification:** Fragile, unmaintainable, blocks upstream updates.
- **Dynamic Bytecode / Sandboxed Node V8 VM:** Overkill for modular monolith architecture in initial phases.

---

## Reason
Manifest-driven extension points allow high flexibility, compile-time and boot-time validation, and seamless future evolution into an enterprise marketplace.

---

## Consequences
- **Positive:** Modules can be toggled per tenant; zero core code modification required for new modules.
- **Negative:** Requires rigorous schema validation for plugin manifests.
