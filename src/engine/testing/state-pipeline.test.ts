import { createTestingStatePipeline } from './state-pipeline';

describe('TestingStatePipeline', () => {
    it('snapshots and restores player state', () => {
        const pipeline = createTestingStatePipeline({
            players: [{ username: 'ari', position: { x: 3200, y: 3201, level: 0 } }],
        });

        pipeline.snapshot('spawn');
        pipeline.movePlayer('ari', { x: 3210, y: 3211, level: 1 });

        expect(pipeline.player('ari')?.position).toEqual({ x: 3210, y: 3211, level: 1 });

        pipeline.restore('spawn');

        expect(pipeline.player('ari')?.position).toEqual({ x: 3200, y: 3201, level: 0 });
    });

    it('jumps into a temporary state and restores the previous state', async () => {
        const pipeline = createTestingStatePipeline({
            players: [{ username: 'main' }],
        });

        await pipeline.withState({ players: [{ username: 'quest-runner', metadata: { quest: 'goblin-diplomacy' } }] }, async state => {
            expect(state.player('main')).toBeNull();
            expect(state.player('quest-runner')?.metadata).toEqual({ quest: 'goblin-diplomacy' });
        });

        expect(pipeline.player('main')).not.toBeNull();
        expect(pipeline.player('quest-runner')).toBeNull();
    });

    it('restores the previous state when a temporary state throws', async () => {
        const pipeline = createTestingStatePipeline({
            players: [{ username: 'main' }],
        });

        await expect(
            pipeline.withState({ players: [{ username: 'broken-state' }] }, async () => {
                throw new Error('scenario failed');
            }),
        ).rejects.toThrow('scenario failed');

        expect(pipeline.player('main')).not.toBeNull();
        expect(pipeline.player('broken-state')).toBeNull();
    });

    it('reuses player world indexes when players leave the state', () => {
        const pipeline = createTestingStatePipeline();

        const firstPlayer = pipeline.addPlayer({ username: 'first' });
        pipeline.removePlayer('first');
        const secondPlayer = pipeline.addPlayer({ username: 'second' });

        expect(firstPlayer.worldIndex).toBe(0);
        expect(secondPlayer.worldIndex).toBe(0);
    });

    it('keeps snapshots isolated from external mutation', () => {
        const pipeline = createTestingStatePipeline({
            players: [{ username: 'ari' }],
        });
        const snapshot = pipeline.snapshot();

        snapshot.state.players[0].position.x = 9999;

        expect(pipeline.player('ari')?.position.x).toBe(3222);
    });

    it('tracks NPC state and tick advancement', () => {
        const pipeline = createTestingStatePipeline({
            npcs: [{ key: 'rs:goblin', position: { x: 3221, y: 3257, level: 0 } }],
        });

        pipeline.advanceTicks(5);
        const npc = pipeline.npc('rs:goblin');

        expect(pipeline.state.tick).toBe(5);
        expect(npc?.worldIndex).toBe(0);
        expect(npc?.position).toEqual({ x: 3221, y: 3257, level: 0 });
    });
});
