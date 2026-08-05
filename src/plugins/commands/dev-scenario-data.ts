import type { SkillName, SkillValue } from '@engine/world/actor/skills';
import type { Item } from '@engine/world/items/item';
import { DEBUG_ROOFTOP_COURSE_KEY, getAgilityCourse } from '@plugins/skills/agility/agility-course-data';
import { MOTHERLODE_AREA_SPAWNS, createMotherlodeState } from '@plugins/skills/motherlode/motherlode-data';
import type { LandscapeObject } from '@runejs/filestore';
import { type DevPositionSnapshot, readDevPosition } from './dev-position-data';

export interface DevScenarioSpawn extends Omit<LandscapeObject, 'x' | 'y' | 'level'> {
    x: number;
    y: number;
    level: number;
}

export interface DevScenarioDefinition {
    key: string;
    aliases: string[];
    name: string;
    defaultPosition?: DevPositionSnapshot;
    inventory: Item[];
    skills: Array<{ skill: SkillName; level: number }>;
    savedMetadata: Record<string, unknown>;
    sessionMetadata: Record<string, unknown>;
    spawns: DevScenarioSpawn[];
}

export interface DevPlayerSnapshot {
    version: 1;
    position: DevPositionSnapshot;
    inventory: Array<Item | null>;
    equipment: Array<Item | null>;
    skills: SkillValue[];
    savedMetadata: Record<string, unknown>;
    sessionMetadata: Record<string, unknown>;
}

export const DEV_SNAPSHOTS_METADATA_KEY = 'devSnapshots';
export const BEFORE_DEVLOAD_SNAPSHOT_NAME = 'before-devload';
export const MAX_DEV_SNAPSHOTS = 20;

const rooftopCourse = getAgilityCourse(DEBUG_ROOFTOP_COURSE_KEY);

if (!rooftopCourse) {
    throw new Error(`Missing built-in agility course ${DEBUG_ROOFTOP_COURSE_KEY}.`);
}

export const DEV_SCENARIOS: DevScenarioDefinition[] = [
    {
        key: 'motherlode',
        aliases: ['mlm'],
        name: 'Motherlode Mine MVP',
        defaultPosition: { x: 3222, y: 3222, level: 0 },
        inventory: [{ itemId: 1265, amount: 1 }],
        skills: [{ skill: 'mining', level: 30 }],
        savedMetadata: { motherlode: createMotherlodeState() },
        sessionMetadata: {},
        spawns: MOTHERLODE_AREA_SPAWNS,
    },
    {
        key: 'rooftop',
        aliases: ['agility', 'roof'],
        name: rooftopCourse.name,
        defaultPosition: { x: 3211, y: 3245, level: 0 },
        inventory: [],
        skills: [{ skill: 'agility', level: 1 }],
        savedMetadata: {},
        sessionMetadata: {
            agilityCourseProgress: { courseKey: rooftopCourse.key, nextStep: 0, laps: 0 },
        },
        spawns: rooftopCourse.spawns.map(spawn => ({
            objectId: spawn.objectId,
            x: spawn.offset.x,
            y: spawn.offset.y,
            level: spawn.offset.level || 0,
            type: spawn.type || 10,
            orientation: spawn.orientation || 0,
        })),
    },
];

export function findDevScenario(value: unknown): DevScenarioDefinition | null {
    if (typeof value !== 'string') {
        return null;
    }

    const key = value.trim().toLowerCase();
    return DEV_SCENARIOS.find(scenario => scenario.key === key || scenario.aliases.includes(key)) || null;
}

export function resolveDevScenarioPosition(
    scenario: DevScenarioDefinition,
    currentPosition: DevPositionSnapshot,
    savedPosition: DevPositionSnapshot | null,
    explicitPosition: DevPositionSnapshot | null,
): DevPositionSnapshot {
    return explicitPosition || savedPosition || scenario.defaultPosition || currentPosition;
}

export function cloneDevState<T>(value: T): T {
    return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

function readItem(value: unknown): Item | null | undefined {
    if (value === null) {
        return null;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return undefined;
    }

    const { itemId, amount } = value as Partial<Item>;
    if (!Number.isFinite(itemId) || !Number.isFinite(amount) || (amount as number) <= 0) {
        return undefined;
    }

    return { itemId: Math.trunc(itemId as number), amount: Math.trunc(amount as number) };
}

function readItems(value: unknown, maximumSize: number): Array<Item | null> | null {
    if (!Array.isArray(value) || value.length > maximumSize) {
        return null;
    }

    const items = value.map(readItem);
    return items.some(item => item === undefined) ? null : (items as Array<Item | null>);
}

function readSkills(value: unknown): SkillValue[] | null {
    if (!Array.isArray(value) || value.length === 0 || value.length > 23) {
        return null;
    }

    const skills: SkillValue[] = [];
    for (const candidate of value) {
        if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
            return null;
        }

        const { exp, level, modifiedLevel } = candidate as Partial<SkillValue>;
        if (!Number.isFinite(exp) || !Number.isFinite(level)) {
            return null;
        }

        const skill: SkillValue = { exp: Math.max(0, Math.trunc(exp as number)), level: Math.max(0, Math.trunc(level as number)) };
        if (Number.isFinite(modifiedLevel)) {
            skill.modifiedLevel = Math.max(0, Math.trunc(modifiedLevel as number));
        }
        skills.push(skill);
    }

    return skills;
}

function readMetadata(value: unknown): Record<string, unknown> | null {
    return value && typeof value === 'object' && !Array.isArray(value) ? cloneDevState(value as Record<string, unknown>) : null;
}

export function readDevPlayerSnapshot(value: unknown): DevPlayerSnapshot | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const candidate = value as Partial<DevPlayerSnapshot>;
    const position = readDevPosition(candidate.position);
    const inventory = readItems(candidate.inventory, 28);
    const equipment = readItems(candidate.equipment, 14);
    const skills = readSkills(candidate.skills);
    const savedMetadata = readMetadata(candidate.savedMetadata);
    const sessionMetadata = readMetadata(candidate.sessionMetadata);

    if (candidate.version !== 1 || !position || !inventory || !equipment || !skills || !savedMetadata || !sessionMetadata) {
        return null;
    }

    return { version: 1, position, inventory, equipment, skills, savedMetadata, sessionMetadata };
}

export function readDevSnapshots(value: unknown): Record<string, DevPlayerSnapshot> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return {};
    }

    const snapshots: Record<string, DevPlayerSnapshot> = {};
    for (const [name, candidate] of Object.entries(value).slice(0, MAX_DEV_SNAPSHOTS)) {
        const snapshot = readDevPlayerSnapshot(candidate);
        const normalizedName = name.trim().toLowerCase();
        if (snapshot && normalizedName) {
            snapshots[normalizedName] = snapshot;
        }
    }
    return snapshots;
}
