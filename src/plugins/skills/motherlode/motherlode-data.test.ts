import { itemIds } from '@engine/world/config/item-ids';
import {
    clampMotherlodeActionCount,
    collectMotherlodeOres,
    countMotherlodeSackOres,
    createMotherlodeState,
    depositMotherlodePayDirt,
    getEligibleMotherlodeRewards,
    MOTHERLODE_HOPPER_CAPACITY,
    MOTHERLODE_SACK_CAPACITY,
    processMotherlodePayDirt,
    readMotherlodeState,
    rollMotherlodeReward,
} from './motherlode-data';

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

    it('deposits pay-dirt into hopper capacity', () => {
        const state = createMotherlodeState();
        const result = depositMotherlodePayDirt(state, 28, 40);

        expect(result).toEqual({
            state: { hopperPayDirt: MOTHERLODE_HOPPER_CAPACITY, sackOres: [] },
            deposited: MOTHERLODE_HOPPER_CAPACITY,
        });

        expect(depositMotherlodePayDirt(result.state, 10, 10).deposited).toBe(0);
    });

    it('processes hopper pay-dirt into the ore sack', () => {
        const state = { hopperPayDirt: 3, sackOres: [] };
        const result = processMotherlodePayDirt(state, 1, 3, () => 0);

        expect(result.processed).toBe(3);
        expect(result.rewards).toEqual([itemIds.ores.copper, itemIds.ores.copper, itemIds.ores.copper]);
        expect(result.state).toEqual({
            hopperPayDirt: 0,
            sackOres: [{ itemId: itemIds.ores.copper, amount: 3 }],
        });
    });

    it('respects ore sack capacity when processing', () => {
        const state = {
            hopperPayDirt: 5,
            sackOres: [{ itemId: itemIds.ores.tin, amount: MOTHERLODE_SACK_CAPACITY - 1 }],
        };
        const result = processMotherlodePayDirt(state, 1, 5, () => 0);

        expect(result.processed).toBe(1);
        expect(result.state.hopperPayDirt).toBe(4);
        expect(countMotherlodeSackOres(result.state)).toBe(MOTHERLODE_SACK_CAPACITY);
    });

    it('collects ore from the sack according to inventory space', () => {
        const state = {
            hopperPayDirt: 0,
            sackOres: [
                { itemId: itemIds.ores.copper, amount: 2 },
                { itemId: itemIds.ores.tin, amount: 2 },
            ],
        };
        const result = collectMotherlodeOres(state, 3);

        expect(result.collected).toEqual([itemIds.ores.copper, itemIds.ores.copper, itemIds.ores.tin]);
        expect(result.state.sackOres).toEqual([{ itemId: itemIds.ores.tin, amount: 1 }]);
    });

    it('sanitizes persisted Motherlode state', () => {
        const state = readMotherlodeState({
            hopperPayDirt: MOTHERLODE_HOPPER_CAPACITY + 10,
            sackOres: [
                { itemId: itemIds.ores.copper, amount: 2.9 },
                { itemId: itemIds.ores.copper, amount: 1 },
                { itemId: itemIds.ores.tin, amount: -5 },
                { itemId: 'bad', amount: 1 },
            ],
        });

        expect(state).toEqual({
            hopperPayDirt: MOTHERLODE_HOPPER_CAPACITY,
            sackOres: [{ itemId: itemIds.ores.copper, amount: 3 }],
        });
    });
});
