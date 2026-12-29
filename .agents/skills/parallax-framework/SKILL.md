---
name: parallax-framework
description: Use for every new Three.js game, prototype, or Three.js to Godot migration. Scaffold games for Godot export and review changes for portable scene data, compatibility and export tests.
---
For a new game locate a clean checkout of https://github.com/parallax-rat/parallax-framework or clone it into a free directory. Read AGENTS.md and docs/guide.md, install locked dependencies with npm ci, then run npm run scaffold -- game_id from a clean framework checkout, then work in the sibling folder. For existing games inspect their instructions and supported schema before changing content. Preserve stable IDs. Put authored data in game/scene.json and implementation in adapters. Keep Three imports out of shared logic.

Before introducing any unsupported behavior, approximate conversion, engine dependency or loss of fidelity, pause that part and ask the project owner. Explain the visible impact, dual implementation cost, deferral and alternatives. Keep working on independent tasks. Record a decision only after approval with scope, date, owner, affected IDs and retest plan in docs/decisions.md. Never infer broader permission. Approval does not bypass validation.

Run npm run check, npm run audit and npm run export:godot. Report missing tools and distinguish structural checks from visual verification. Preserve previous exports.
