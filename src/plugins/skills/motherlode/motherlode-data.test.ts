import { itemIds } from '@engine/world/config/item-ids';
import { clampMotherlodeActionCount, getEligibleMotherlodeRewards, rollMotherlodeReward } from './motherlode-data';

describe('motherlode data helpers', () => {
    it('filters rewards by mining level', () => {
        expect(getEligibleMotherlodeRewards(1).map(reward => reward.itemId)).toEqual([itemIds.ores.copper, itemIds.ores.tin]);
        expect(getEligibleMotherlodeRewards(30).map(reward => reward.itemId)).toContain(itemIds.ores.coal);
        expect(getEligibleMotherlodeRewards(84).map(reward => reward.itemId)).not.toContain(itemIds.ores.runite);
        expect(getEligibleMotherlodeRewards(85).map(reward => reward.itemId)).toContain(itemIds.ores.runite);
    });

    it('rolls a weighted reward from the eligible table', () => {
        expect(rollMotherlodeReward(1, () => 0)).toBe(itemIds.ores.copper);
        expect(rollMotherlodeReward(1, () => 0.99)).toBe(itemIds.ores.tin);
        expect(rollMotherlodeReward(0, () => 0.99)).toBe(itemIds.ores.copper);
    });

    it('clamps requested action counts to available work', () => {
        expect(clampMotherlodeActionCount(10, 3)).toBe(3);
        expect(clampMotherlodeActionCount(2.8, 10)).toBe(2);
        expect(clampMotherlodeActionCount(-1, 10)).toBe(0);
        expect(clampMotherlodeActionCount(Number.NaN, 10)).toBe(0);
    });
});
