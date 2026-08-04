import { DEV_SCENARIOS, MAX_DEV_SNAPSHOTS, findDevScenario, readDevPlayerSnapshot, readDevSnapshots } from './dev-scenario-data';

const validSnapshot = {
    version: 1,
    position: { x: 3200, y: 3201, level: 0 },
    inventory: [{ itemId: 1265, amount: 1 }, null],
    equipment: [],
    skills: [{ level: 1, exp: 0 }],
    savedMetadata: { motherlode: { hopperPayDirt: 4 } },
    sessionMetadata: { agilityCourseProgress: { nextStep: 2 } },
};

describe('dev scenarios', () => {
    it('finds built-in scenarios by canonical key and alias', () => {
        expect(findDevScenario(' MOTHERLODE ')?.key).toBe('motherlode');
        expect(findDevScenario('mlm')?.key).toBe('motherlode');
        expect(findDevScenario('roof')?.key).toBe('rooftop');
        expect(findDevScenario('missing')).toBeNull();
    });

    it('provides complete built-in scenario fixtures', () => {
        expect(DEV_SCENARIOS.map(scenario => scenario.key)).toEqual(['motherlode', 'rooftop']);
        DEV_SCENARIOS.forEach(scenario => {
            expect(scenario.spawns.length).toBeGreaterThan(0);
            expect(scenario.skills.length).toBeGreaterThan(0);
        });
    });
});

describe('dev player snapshots', () => {
    it('reads a complete persisted player snapshot defensively', () => {
        expect(readDevPlayerSnapshot(validSnapshot)).toEqual(validSnapshot);
        expect(readDevPlayerSnapshot({ ...validSnapshot, version: 2 })).toBeNull();
        expect(readDevPlayerSnapshot({ ...validSnapshot, inventory: [{ itemId: 1265, amount: 0 }] })).toBeNull();
        expect(readDevPlayerSnapshot({ ...validSnapshot, skills: [] })).toBeNull();
    });

    it('drops corrupt snapshots and caps persisted snapshot count', () => {
        const snapshots: Record<string, unknown> = Object.fromEntries(
            Array.from({ length: MAX_DEV_SNAPSHOTS + 2 }, (_, index) => [`snapshot-${index}`, validSnapshot]),
        );
        snapshots.corrupt = { nope: true };

        const parsed = readDevSnapshots(snapshots);
        expect(Object.keys(parsed)).toHaveLength(MAX_DEV_SNAPSHOTS);
        expect(parsed.corrupt).toBeUndefined();
    });
});
