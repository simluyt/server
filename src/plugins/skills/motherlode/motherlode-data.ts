import { itemIds } from '@engine/world/config/item-ids';

export interface MotherlodeReward {
    itemId: number;
    level: number;
    weight: number;
}

export const MOTHERLODE_REQUIRED_MINING_LEVEL = 1;
export const MOTHERLODE_PAY_DIRT_ITEM_ID = itemIds.ores.clay;
export const MOTHERLODE_MINE_EXPERIENCE = 12;
export const MOTHERLODE_WASH_EXPERIENCE = 3;
export const MOTHERLODE_VEIN_OBJECT_IDS = [
    4976, 4977, 4978, 4979, 4980, 4981, 4982, 4983, 4984, 4985, 4986, 4987, 4988, 4989, 4990, 4991, 4992, 4993, 4994, 4995, 4996, 5989,
    5990, 5991, 12941, 12942, 12943,
];
export const MOTHERLODE_WASHER_OBJECT_IDS = [2719, 2720];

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

export function clampMotherlodeActionCount(requested: number, available: number): number {
    if (!Number.isFinite(requested)) {
        return 0;
    }

    return Math.max(0, Math.min(Math.trunc(requested), available));
}
