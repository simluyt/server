import { itemIds } from '@engine/world/config/item-ids';

export interface MotherlodeReward {
    itemId: number;
    level: number;
    weight: number;
}

export interface MotherlodePendingOre {
    itemId: number;
    amount: number;
}

export interface MotherlodeState {
    hopperPayDirt: number;
    sackOres: MotherlodePendingOre[];
}

export interface MotherlodeDepositResult {
    state: MotherlodeState;
    deposited: number;
}

export interface MotherlodeProcessResult {
    state: MotherlodeState;
    processed: number;
    rewards: number[];
}

export interface MotherlodeCollectResult {
    state: MotherlodeState;
    collected: number[];
}

export const MOTHERLODE_REQUIRED_MINING_LEVEL = 1;
export const MOTHERLODE_PAY_DIRT_ITEM_ID = itemIds.ores.clay;
export const MOTHERLODE_MINE_EXPERIENCE = 12;
export const MOTHERLODE_WASH_EXPERIENCE = 3;
export const MOTHERLODE_HOPPER_CAPACITY = 28;
export const MOTHERLODE_SACK_CAPACITY = 81;
export const MOTHERLODE_VEIN_OBJECT_IDS = [
    4976, 4977, 4978, 4979, 4980, 4981, 4982, 4983, 4984, 4985, 4986, 4987, 4988, 4989, 4990, 4991, 4992, 4993, 4994, 4995, 4996, 5989,
    5990, 5991, 12941, 12942, 12943,
];
export const MOTHERLODE_WASHER_OBJECT_IDS = [2719, 2720];
export const MOTHERLODE_SACK_OBJECT_IDS = [365, 2212, 2354, 2355, 2356];

export const MOTHERLODE_REWARDS: MotherlodeReward[] = [
    { itemId: itemIds.ores.copper, level: 1, weight: 35 },
    { itemId: itemIds.ores.tin, level: 1, weight: 35 },
    { itemId: itemIds.ores.iron, level: 15, weight: 28 },
    { itemId: itemIds.ores.coal, level: 30, weight: 22 },
    { itemId: itemIds.ores.gold, level: 40, weight: 12 },
    { itemId: itemIds.ores.mithril, level: 55, weight: 8 },
    { itemId: itemIds.ores.adamantite, level: 70, weight: 4 },
    { itemId: itemIds.ores.runite, level: 85, weight: 1 },
];

export const MOTHERLODE_AREA_SPAWNS = [
    { objectId: 4976, x: -2, y: 0, level: 0, type: 10, orientation: 0 },
    { objectId: 4977, x: -2, y: 1, level: 0, type: 10, orientation: 0 },
    { objectId: 4978, x: -2, y: 2, level: 0, type: 10, orientation: 0 },
    { objectId: 4979, x: -1, y: 3, level: 0, type: 10, orientation: 0 },
    { objectId: 2719, x: 1, y: 1, level: 0, type: 10, orientation: 0 },
    { objectId: 365, x: 2, y: 1, level: 0, type: 10, orientation: 0 },
];

export function createMotherlodeState(): MotherlodeState {
    return {
        hopperPayDirt: 0,
        sackOres: [],
    };
}

export function countMotherlodeSackOres(state: MotherlodeState): number {
    return state.sackOres.reduce((total, ore) => total + ore.amount, 0);
}

export function readMotherlodeState(value: unknown): MotherlodeState {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return createMotherlodeState();
    }

    const candidate = value as Partial<MotherlodeState>;
    const hopperPayDirt =
        typeof candidate.hopperPayDirt === 'number' && Number.isFinite(candidate.hopperPayDirt)
            ? Math.max(0, Math.trunc(candidate.hopperPayDirt))
            : 0;

    const sackOres = Array.isArray(candidate.sackOres)
        ? candidate.sackOres
              .map(ore => {
                  if (!ore || typeof ore !== 'object') {
                      return null;
                  }

                  const { itemId, amount } = ore as Partial<MotherlodePendingOre>;
                  if (typeof itemId !== 'number' || typeof amount !== 'number' || !Number.isFinite(itemId) || !Number.isFinite(amount)) {
                      return null;
                  }

                  const normalizedAmount = Math.trunc(amount);
                  if (normalizedAmount <= 0) {
                      return null;
                  }

                  return {
                      itemId: Math.trunc(itemId),
                      amount: normalizedAmount,
                  };
              })
              .filter((ore): ore is MotherlodePendingOre => ore !== null)
        : [];

    return {
        hopperPayDirt: Math.min(hopperPayDirt, MOTHERLODE_HOPPER_CAPACITY),
        sackOres: limitMotherlodeOres(mergeMotherlodeOres(sackOres), MOTHERLODE_SACK_CAPACITY),
    };
}

export function mergeMotherlodeOres(ores: MotherlodePendingOre[]): MotherlodePendingOre[] {
    const merged = new Map<number, number>();

    ores.forEach(ore => {
        merged.set(ore.itemId, (merged.get(ore.itemId) || 0) + ore.amount);
    });

    return Array.from(merged.entries())
        .sort(([leftItemId], [rightItemId]) => leftItemId - rightItemId)
        .map(([itemId, amount]) => ({ itemId, amount }));
}

export function limitMotherlodeOres(ores: MotherlodePendingOre[], capacity: number): MotherlodePendingOre[] {
    const limitedOres: MotherlodePendingOre[] = [];
    let remainingCapacity = Math.max(0, capacity);

    for (const ore of ores) {
        if (remainingCapacity <= 0) {
            break;
        }

        const amount = Math.min(ore.amount, remainingCapacity);
        if (amount > 0) {
            limitedOres.push({ itemId: ore.itemId, amount });
        }

        remainingCapacity -= amount;
    }

    return limitedOres;
}

export function getEligibleMotherlodeRewards(miningLevel: number): MotherlodeReward[] {
    return MOTHERLODE_REWARDS.filter(reward => miningLevel >= reward.level);
}

export function rollMotherlodeReward(miningLevel: number, random: () => number = Math.random): number {
    const rewards = getEligibleMotherlodeRewards(miningLevel);
    if (rewards.length === 0) {
        return MOTHERLODE_REWARDS[0].itemId;
    }

    const totalWeight = rewards.reduce((total, reward) => total + reward.weight, 0);
    let roll = random() * totalWeight;

    for (const reward of rewards) {
        roll -= reward.weight;
        if (roll < 0) {
            return reward.itemId;
        }
    }

    return rewards[rewards.length - 1].itemId;
}

export function depositMotherlodePayDirt(
    state: MotherlodeState,
    requested: number,
    availablePayDirt: number,
    hopperCapacity: number = MOTHERLODE_HOPPER_CAPACITY,
): MotherlodeDepositResult {
    const hopperSpace = Math.max(0, hopperCapacity - state.hopperPayDirt);
    const deposited = clampMotherlodeActionCount(requested, Math.min(availablePayDirt, hopperSpace));

    return {
        state: {
            ...state,
            hopperPayDirt: state.hopperPayDirt + deposited,
        },
        deposited,
    };
}

export function processMotherlodePayDirt(
    state: MotherlodeState,
    miningLevel: number,
    requested: number,
    random: () => number = Math.random,
    sackCapacity: number = MOTHERLODE_SACK_CAPACITY,
): MotherlodeProcessResult {
    const sackSpace = Math.max(0, sackCapacity - countMotherlodeSackOres(state));
    const processed = clampMotherlodeActionCount(requested, Math.min(state.hopperPayDirt, sackSpace));
    const rewards: number[] = [];

    for (let i = 0; i < processed; i++) {
        rewards.push(rollMotherlodeReward(miningLevel, random));
    }

    return {
        state: {
            hopperPayDirt: state.hopperPayDirt - processed,
            sackOres: mergeMotherlodeOres([...state.sackOres, ...rewards.map(itemId => ({ itemId, amount: 1 }))]),
        },
        processed,
        rewards,
    };
}

export function collectMotherlodeOres(state: MotherlodeState, openSlots: number): MotherlodeCollectResult {
    const collectCount = clampMotherlodeActionCount(openSlots, countMotherlodeSackOres(state));
    const collected: number[] = [];
    const remainingOres: MotherlodePendingOre[] = [];
    let remainingSlots = collectCount;

    for (const ore of state.sackOres) {
        const amountToCollect = Math.min(ore.amount, remainingSlots);

        for (let i = 0; i < amountToCollect; i++) {
            collected.push(ore.itemId);
        }

        const leftoverAmount = ore.amount - amountToCollect;
        if (leftoverAmount > 0) {
            remainingOres.push({ itemId: ore.itemId, amount: leftoverAmount });
        }

        remainingSlots -= amountToCollect;
    }

    return {
        state: {
            ...state,
            sackOres: remainingOres,
        },
        collected,
    };
}

export function clampMotherlodeActionCount(requested: number, available: number): number {
    if (!Number.isFinite(requested)) {
        return 0;
    }

    return Math.max(0, Math.min(Math.trunc(requested), available));
}
