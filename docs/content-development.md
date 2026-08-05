# Content development runbook

This fork is set up for fast server-side content iteration: keep the pipeline green, run the local server stack, jump a character to exact test spots, and build new gameplay around existing cache assets.

## Check content changes

Run the dedicated gate before pushing content work:

```sh
npm run content:check
```

That runs TypeScript, Biome lint, Jest in-band, the production build, and a runtime smoke test. The smoke test launches the update, login, and game servers, verifies that all three configured ports accept connections, and then shuts the processes down. The same command is used by `.github/workflows/testing.yml`.

To rerun only the runtime check after a successful build:

```sh
npm run test:smoke
```

GitHub Actions runs the pipeline automatically for every pull request and for pushes to `master`, `develop`, `feature/**`, and `codex/**`. You can also open the repository's Actions tab, choose **Testing Pipeline**, and use **Run workflow** for an on-demand test.

For state-only tests, use the lightweight harness:

```ts
import { createTestingStatePipeline } from '@engine/testing';

const pipeline = createTestingStatePipeline({
    players: [{ username: 'tester', position: { x: 3222, y: 3222, level: 0 } }],
});

pipeline.snapshot('spawn');
pipeline.movePlayer('tester', { x: 3748, y: 5666, level: 0 });
pipeline.restore('spawn');
```

Use that harness when a test needs player, NPC, inventory, metadata, or position state without sockets, cache parsing, or the live world tick.

## Run the local server

Requirements:

- Node.js 24 or newer.
- `npm install` or `npm ci` has been run.
- `cache/` contains the build 435 cache files.
- `config/server-config.json` exists if you need custom ports, RSA keys, or save paths. Start from `config/server-config.example.json`.
- The #435 client points at the login/update/game ports used by your config.

Use the full content-dev stack while editing plugins:

```sh
npm run content:dev
```

That builds once, starts the build watcher, starts the update server, starts the login server, and starts the game server. Default ports from the example config are:

- update: `43592`
- login: `43591`
- game: `43594`

For a built stack without the source watcher:

```sh
npm run build
npm run standalone
```

For Docker:

```sh
docker-compose build
docker-compose up
```

## Jump to exact player state

The debug position commands persist through `player.savedMetadata`, so they survive logout.

Useful commands:

- `::pos` prints the current position.
- `::tele 3222 3222 0` teleports directly to a coordinate.
- `::markspot mlm` saves the current coordinate as `mlm`.
- `::spot mlm` teleports back to that saved spot.
- `::spots` lists saved spots.
- `::delspot mlm` deletes a saved spot.
- `::setloginspot` makes the current coordinate the automatic login spot.
- `::loginspotat 3748 5666 0` sets an automatic login spot by coordinate.
- `::gotologinspot` jumps to the saved login spot immediately.
- `::clearloginspot` disables automatic login teleporting.

Use `::setloginspot` before logging out when you want the next login to land exactly at a content test location.

## Load complete developer scenarios

Named scenarios prepare the character and nearby test objects in one command:

- `::devload motherlode` resets the Motherlode state, sets Mining to 30, gives a bronze pickaxe, and spawns the test mine.
- `::devload rooftop` resets rooftop progress, sets Agility to 1, and spawns the debug course.
- `::devscenarios` lists the available built-in scenarios.

Each built-in scenario has a deterministic default location. `motherlode` loads at `3222, 3222, 0`, while `rooftop` loads at `3211, 3245, 0`. Override the default by saving a spot with the scenario name, for example `::markspot motherlode`, or provide coordinates directly with `::devload motherlode 3200 3200 0`.

Loading a scenario automatically saves the current character as `before-devload`. Restore it with `::devrestore`, or manage named full-player snapshots with:

- `::devsave name` saves position, inventory, equipment, skills, saved metadata, and session metadata.
- `::devrestore name` restores that state and removes scenery from the active developer scenario.
- `::devsnapshots` lists snapshots.
- `::devdelsnapshot name` deletes a snapshot.

Snapshots are stored with the player save and are limited to 20 per character. Dynamically spawned scenery is not serialized into a snapshot; built-in scenarios recreate their own scenery when loaded.

## Motherlode MVP slice

The first Motherlode-style loop is server-side and reusable. It uses existing assets, with clay temporarily standing in for pay-dirt because this repo does not yet define a real pay-dirt item. Hopper and ore sack state are stored on the player in saved metadata.

Command loop:

- `::mlkit` gives a bronze pickaxe if needed.
- `::mlarea` spawns a small test mine around your current tile and resets Motherlode state.
- `::mlmine 5` mines up to five pay-dirt placeholders.
- `::mldeposit` moves inventory pay-dirt into the hopper.
- `::mlwash` processes hopper pay-dirt into weighted ores held in the ore sack.
- `::mlcollect` collects as many sack ores as your inventory can hold.
- `::mlstate` prints inventory pay-dirt, hopper count, and sack count.
- `::mlreset` clears hopper and sack state.

Spawnable object loop:

- `::mlarea` spawns mineral veins, hopper controls, and a sack together.
- use `Mine` on mineral veins to gather pay-dirt placeholders.
- use `Operate` on hopper controls to deposit inventory pay-dirt and process hopper pay-dirt into the sack.
- use `Search` on sacks to collect processed ores.

Manual object IDs:

- `::scene 4976` spawns a mineral vein.
- `::scene 2719` spawns hopper controls.
- `::scene 365` spawns sacks.

The reward table lives in `src/plugins/skills/motherlode/motherlode-data.ts`; the hook and commands live in `src/plugins/skills/motherlode/motherlode.plugin.ts`.

## Agility test slice

The agility plugin is data-driven: object IDs, option names, level requirements, XP, animation, offset, and message live in `src/plugins/skills/agility/agility-course-data.ts`.

Debug rooftop course:

- `::roofcourse` spawns a five-obstacle rooftop-style course around your current tile and resets course progress.
- `::roofstate` prints the active course key, next expected step, and completed laps.
- `::roofreset` clears active course progress.

Use the spawned objects in order:

1. crumbling wall: `Climb-over`
2. log balance: `Walk-across`
3. balancing rope: `Walk-on`
4. balancing ledge: `Walk-across`
5. tree branch: `Climb-down`

The final obstacle awards lap bonus XP and resets the course to step 0. The spawned course uses existing build-435 agility assets, so it is rooftop-inspired rather than a new cache-backed OSRS rooftop map.

Standalone obstacle tests:

- `::scene 9300` spawns a fence. Use `Jump-over`.
- `::scene 12982` spawns a stile. Use `Climb-over`.
- `::scene 4918` spawns a mine cart. Use `Climb over`.

Add a real rooftop course by extending `AGILITY_OBSTACLES` and `AGILITY_COURSES` with the real object IDs, spawn layout, per-step movement offsets, and lap reward.

## What belongs server-side

Server-side content is what this repo can add safely today:

- object, NPC, item, button, and command hooks in `src/plugins/`
- skill logic, XP, rewards, requirements, inventory changes, and metadata
- world, player, NPC, and item state used by tests
- spawn config and item/NPC config that reference existing cache IDs

Client/cache work is separate:

- new models, map edits, animations, sprites, and item/object definitions require a cache or client asset workflow
- until that exists, prefer reusing known cache object IDs and item IDs
- do not add duplicate item configs for an existing `game_id`; the config loader maps by game ID and duplicates can override each other
