# Testing state pipeline

Use `TestingStatePipeline` when a test needs to jump between world/player states without starting sockets, cache loading, or the live world tick.

```ts
import { createTestingStatePipeline } from '@engine/testing';

const pipeline = createTestingStatePipeline({
    players: [{ username: 'ari', position: { x: 3200, y: 3201, level: 0 } }],
});

pipeline.snapshot('spawn');
pipeline.movePlayer('ari', { x: 3210, y: 3211 });
pipeline.restore('spawn');

await pipeline.withState({ players: [{ username: 'quest-runner' }] }, async state => {
    // Assertions in a temporary state.
});
```

The harness stores serializable state only. That keeps scenarios fast, deterministic, and easy to restore. Use `new World({ startTick: false, loadScenery: false })` for narrow tests that need the real `World` class without booting the server loop.
