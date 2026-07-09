import { normalizeSpotName, readDevPosition } from './dev-position-data';

describe('dev position command helpers', () => {
    it('reads persisted dev positions defensively', () => {
        expect(readDevPosition({ x: 3200.8, y: 3210.2, level: 1 })).toEqual({ x: 3200, y: 3210, level: 1 });
        expect(readDevPosition(null)).toBeNull();
        expect(readDevPosition({ x: 3200, y: '3210', level: 1 })).toBeNull();
        expect(readDevPosition([3200, 3210, 1])).toBeNull();
    });

    it('normalizes spot names for command use', () => {
        expect(normalizeSpotName(' MLM ')).toBe('mlm');
        expect(normalizeSpotName('')).toBe('default');
        expect(normalizeSpotName(undefined)).toBe('default');
    });
});
