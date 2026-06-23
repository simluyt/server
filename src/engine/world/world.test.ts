import type { Npc } from '@engine/world/actor/npc';
import type { Player } from '@engine/world/actor/player/player';

jest.mock('@engine/action/loader', () => ({
    loadActionFiles: jest.fn(),
}));

jest.mock('@engine/plugins/loader', () => ({
    loadPlugins: jest.fn(),
}));

jest.mock('@engine/world/actor/npc', () => ({
    Npc: class Npc {},
}));

jest.mock('@engine/world/actor/player/player', () => ({
    Player: class Player {},
}));

jest.mock('chokidar', () => ({
    watch: jest.fn(),
}));

const { World } = require('./world') as typeof import('./world');

function createPlayerStub(username: string): Player {
    return {
        username,
        worldIndex: -1,
        equals(otherPlayer: Player) {
            return otherPlayer === this;
        },
    } as unknown as Player;
}

function createNpcStub(): Npc {
    return {
        exists: true,
        worldIndex: -1,
        init: jest.fn().mockResolvedValue(undefined),
        equals(otherNpc: Npc) {
            return otherNpc === this;
        },
    } as unknown as Npc;
}

describe('World', () => {
    describe('slot registration', () => {
        it('reuses a player slot after the player is deregistered', () => {
            const world = new World({ startTick: false, loadScenery: false });
            const firstPlayer = createPlayerStub('first');
            const secondPlayer = createPlayerStub('second');

            expect(world.registerPlayer(firstPlayer)).toBe(true);
            expect(firstPlayer.worldIndex).toBe(0);

            world.deregisterPlayer(firstPlayer);

            expect(world.playerSlotsRemaining()).toBe(World.MAX_PLAYERS);
            expect(world.registerPlayer(secondPlayer)).toBe(true);
            expect(secondPlayer.worldIndex).toBe(0);
        });

        it('reuses an NPC slot after the NPC is deregistered', async () => {
            const world = new World({ startTick: false, loadScenery: false });
            const firstNpc = createNpcStub();
            const secondNpc = createNpcStub();

            expect(await world.registerNpc(firstNpc)).toBe(true);
            expect(firstNpc.worldIndex).toBe(0);

            world.deregisterNpc(firstNpc);

            expect(firstNpc.exists).toBe(false);
            expect(await world.registerNpc(secondNpc)).toBe(true);
            expect(secondNpc.worldIndex).toBe(0);
        });
    });
});
