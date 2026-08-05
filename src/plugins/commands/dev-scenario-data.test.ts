import {
    DEV_SCENARIOS,
    MAX_DEV_SNAPSHOTS,
    findDevScenario,
    readDevPlayerSnapshot,
    readDevSnapshots,
    resolveDevScenarioPosition,
} from './dev-scenario-data';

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

    it('teleports a built-in scenario to its deterministic default position', () => {
        const scenario = findDevScenario('motherlode');
        expect(scenario).not.toBeNull();

        expect(resolveDevScenarioPosition(scenario!, { x: 3231, y: 3239, level: 0 }, null, null)).toEqual({
            x: 3222,
            y: 3222,
            level: 0,
        });
    });

    it('prefers explicit coordinates, then a saved scenario spot, over the built-in position', () => {
        const scenario = findDevScenario('motherlode')!;
        const current = { x: 3231, y: 3239, level: 0 };
        const saved = { x: 3100, y: 3101, level: 1 };
        const explicit = { x: 3000, y: 3001, level: 2 };

        expect(resolveDevScenarioPosition(scenario, current, saved, null)).toEqual(saved);
        expect(resolveDevScenarioPosition(scenario, current, saved, explicit)).toEqual(explicit);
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
