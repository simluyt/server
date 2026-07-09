export interface DevPositionSnapshot {
    x: number;
    y: number;
    level: number;
}

export const DEV_SPOTS_METADATA_KEY = 'devSpots';
export const DEV_LOGIN_POSITION_METADATA_KEY = 'devLoginPosition';
export const DEFAULT_SPOT_NAME = 'default';

export function readDevPosition(value: unknown): DevPositionSnapshot | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const { x, y, level } = value as Partial<DevPositionSnapshot>;
    if (typeof x !== 'number' || typeof y !== 'number' || typeof level !== 'number') {
        return null;
    }

    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(level)) {
        return null;
    }

    return {
        x: Math.trunc(x),
        y: Math.trunc(y),
        level: Math.trunc(level),
    };
}

export function normalizeSpotName(value: unknown): string {
    if (typeof value !== 'string') {
        return DEFAULT_SPOT_NAME;
    }

    const normalized = value.trim().toLowerCase();
    return normalized || DEFAULT_SPOT_NAME;
}
