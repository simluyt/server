import type { Item } from '@engine/world/items/item';

export interface PositionState {
    x: number;
    y: number;
    level: number;
}

export type ContainerState = Array<Item | null>;
export type MetadataState = Record<string, unknown>;
export type SkillStateMap = Record<string, { level?: number; exp?: number }>;

export interface PlayerTestState {
    username: string;
    worldIndex: number;
    position: PositionState;
    instanceId: string;
    inventory: ContainerState;
    equipment: ContainerState;
    bank: ContainerState;
    skills: SkillStateMap;
    metadata: MetadataState;
    savedMetadata: MetadataState;
    active: boolean;
    rights: number;
}

export interface NpcTestState {
    key: string;
    id?: number;
    worldIndex: number;
    position: PositionState;
    instanceId: string;
    metadata: MetadataState;
    active: boolean;
}

export interface WorldTestState {
    tick: number;
    instanceId: string;
    players: PlayerTestState[];
    npcs: NpcTestState[];
    metadata: MetadataState;
}

export interface WorldStateSnapshot {
    label?: string;
    createdAtTick: number;
    state: WorldTestState;
}

export type PlayerStateInput = Partial<Omit<PlayerTestState, 'username'>> & Pick<PlayerTestState, 'username'>;
export type NpcStateInput = Partial<Omit<NpcTestState, 'key'>> & Pick<NpcTestState, 'key'>;
export type WorldStateInput = Partial<Omit<WorldTestState, 'players' | 'npcs'>> & {
    players?: PlayerStateInput[];
    npcs?: NpcStateInput[];
};

const DEFAULT_INSTANCE_ID = 'test:global';

function cloneValue<T>(value: T): T {
    return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

function normalizePosition(position?: Partial<PositionState>): PositionState {
    return {
        x: position?.x ?? 3222,
        y: position?.y ?? 3222,
        level: position?.level ?? 0,
    };
}

function nextAvailableIndex(entries: Array<{ worldIndex: number }>): number {
    const usedIndexes = new Set(entries.map(entry => entry.worldIndex));
    let index = 0;
    while (usedIndexes.has(index)) {
        index++;
    }
    return index;
}

function assertUniqueWorldIndexes(entries: Array<{ worldIndex: number }>, label: string): void {
    const indexes = new Set<number>();
    for (const entry of entries) {
        if (indexes.has(entry.worldIndex)) {
            throw new Error(`Duplicate ${label} world index ${entry.worldIndex}.`);
        }
        indexes.add(entry.worldIndex);
    }
}

function normalizePlayer(input: PlayerStateInput, existingPlayers: PlayerTestState[], defaultInstanceId: string): PlayerTestState {
    return {
        username: input.username,
        worldIndex: input.worldIndex ?? nextAvailableIndex(existingPlayers),
        position: normalizePosition(input.position),
        instanceId: input.instanceId ?? defaultInstanceId,
        inventory: cloneValue(input.inventory ?? []),
        equipment: cloneValue(input.equipment ?? []),
        bank: cloneValue(input.bank ?? []),
        skills: cloneValue(input.skills ?? {}),
        metadata: cloneValue(input.metadata ?? {}),
        savedMetadata: cloneValue(input.savedMetadata ?? {}),
        active: input.active ?? true,
        rights: input.rights ?? 0,
    };
}

function normalizeNpc(input: NpcStateInput, existingNpcs: NpcTestState[], defaultInstanceId: string): NpcTestState {
    return {
        key: input.key,
        id: input.id,
        worldIndex: input.worldIndex ?? nextAvailableIndex(existingNpcs),
        position: normalizePosition(input.position),
        instanceId: input.instanceId ?? defaultInstanceId,
        metadata: cloneValue(input.metadata ?? {}),
        active: input.active ?? true,
    };
}

function normalizeWorld(input: WorldStateInput = {}): WorldTestState {
    const instanceId = input.instanceId ?? DEFAULT_INSTANCE_ID;
    const players: PlayerTestState[] = [];
    const npcs: NpcTestState[] = [];

    for (const player of input.players ?? []) {
        players.push(normalizePlayer(player, players, instanceId));
    }
    for (const npc of input.npcs ?? []) {
        npcs.push(normalizeNpc(npc, npcs, instanceId));
    }

    assertUniqueWorldIndexes(players, 'player');
    assertUniqueWorldIndexes(npcs, 'npc');

    return {
        tick: input.tick ?? 0,
        instanceId,
        players,
        npcs,
        metadata: cloneValue(input.metadata ?? {}),
    };
}

export class TestingStatePipeline {
    private currentState: WorldTestState;
    private readonly snapshots = new Map<string, WorldStateSnapshot>();

    public constructor(initialState: WorldStateInput = {}) {
        this.currentState = normalizeWorld(initialState);
    }

    public get state(): WorldTestState {
        return cloneValue(this.currentState);
    }

    public snapshot(label?: string): WorldStateSnapshot {
        const snapshot = {
            label,
            createdAtTick: this.currentState.tick,
            state: this.state,
        };

        if (label) {
            this.snapshots.set(label, cloneValue(snapshot));
        }

        return cloneValue(snapshot);
    }

    public restore(snapshotOrLabel: WorldStateSnapshot | string): WorldTestState {
        const snapshot = typeof snapshotOrLabel === 'string' ? this.snapshots.get(snapshotOrLabel) : snapshotOrLabel;
        if (!snapshot) {
            throw new Error(`Unknown world state snapshot "${snapshotOrLabel}".`);
        }

        this.currentState = normalizeWorld(snapshot.state);
        return this.state;
    }

    public jumpTo(stateOrSnapshot: WorldStateInput | WorldStateSnapshot): WorldTestState {
        const state = 'state' in stateOrSnapshot ? stateOrSnapshot.state : stateOrSnapshot;
        this.currentState = normalizeWorld(state);
        return this.state;
    }

    public async withState<T>(
        stateOrSnapshot: WorldStateInput | WorldStateSnapshot,
        run: (pipeline: TestingStatePipeline) => T | Promise<T>,
    ): Promise<T> {
        const previousState = this.snapshot();
        this.jumpTo(stateOrSnapshot);

        try {
            return await run(this);
        } finally {
            this.restore(previousState);
        }
    }

    public reset(state: WorldStateInput = {}): WorldTestState {
        this.currentState = normalizeWorld(state);
        return this.state;
    }

    public advanceTicks(count: number = 1): WorldTestState {
        if (!Number.isInteger(count) || count < 0) {
            throw new Error('Tick count must be a positive integer.');
        }

        this.currentState.tick += count;
        return this.state;
    }

    public addPlayer(input: PlayerStateInput): PlayerTestState {
        if (this.currentState.players.some(player => player.username === input.username)) {
            throw new Error(`Player "${input.username}" already exists in this test state.`);
        }

        const player = normalizePlayer(input, this.currentState.players, this.currentState.instanceId);
        this.currentState.players.push(player);
        this.currentState.players.sort((a, b) => a.worldIndex - b.worldIndex);
        return cloneValue(player);
    }

    public player(username: string): PlayerTestState | null {
        const player = this.currentState.players.find(player => player.username === username);
        return player ? cloneValue(player) : null;
    }

    public movePlayer(username: string, position: Partial<PositionState>): PlayerTestState {
        return this.updatePlayer(username, { position: normalizePosition(position) });
    }

    public updatePlayer(username: string, patch: Partial<Omit<PlayerTestState, 'username' | 'worldIndex'>>): PlayerTestState {
        const player = this.currentState.players.find(player => player.username === username);
        if (!player) {
            throw new Error(`Player "${username}" does not exist in this test state.`);
        }

        Object.assign(player, cloneValue(patch));
        if (patch.position) {
            player.position = normalizePosition(patch.position);
        }

        return cloneValue(player);
    }

    public removePlayer(username: string): PlayerTestState | null {
        const index = this.currentState.players.findIndex(player => player.username === username);
        if (index === -1) {
            return null;
        }

        const [removedPlayer] = this.currentState.players.splice(index, 1);
        return cloneValue(removedPlayer);
    }

    public addNpc(input: NpcStateInput): NpcTestState {
        const npc = normalizeNpc(input, this.currentState.npcs, this.currentState.instanceId);
        this.currentState.npcs.push(npc);
        this.currentState.npcs.sort((a, b) => a.worldIndex - b.worldIndex);
        return cloneValue(npc);
    }

    public npc(key: string): NpcTestState | null {
        const npc = this.currentState.npcs.find(npc => npc.key === key);
        return npc ? cloneValue(npc) : null;
    }

    public removeNpc(worldIndex: number): NpcTestState | null {
        const index = this.currentState.npcs.findIndex(npc => npc.worldIndex === worldIndex);
        if (index === -1) {
            return null;
        }

        const [removedNpc] = this.currentState.npcs.splice(index, 1);
        return cloneValue(removedNpc);
    }
}

export function createTestingStatePipeline(initialState: WorldStateInput = {}): TestingStatePipeline {
    return new TestingStatePipeline(initialState);
}
