# Contributing

Start with the [guide](docs/guide.md). Fork, branch from main, run npm ci and reproduce the baseline. For bugs include OS, Node and Godot versions, a minimal scene, failing command and expected result. Remove private paths and proprietary assets.

For a new component, first discuss the use case and conversion strategy. Describe units, defaults, failure cases, limitations and one observable result in each engine. Obtain the project owner's decision before accepting a partial mapping. Never mark a deferred implementation verified.

1. Extend schemas/game.json and the Game type in src/core.ts. Add reference checks.
2. Implement the Three adapter and native creation and reload checks in tools/export.gd. Make component dispatch explicit in each adapter.
3. Update schemas/compatibility.json. Keep unknown input fail-closed.
4. Add valid, invalid and boundary fixtures in tools/test.ts. Update the guide, sample and roadmap as needed.
5. Run npm run check, npm run audit and npm run export:godot. Report versions, counts, untested platforms and visual differences in the pull request.

Keep pull requests focused. Exclude builds, dependencies, secrets and unlicensed assets. Include attribution for third-party work. Submit contributions under the repository's MIT license.
