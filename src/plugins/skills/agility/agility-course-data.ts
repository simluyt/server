import { animationIds } from '@engine/world/config/animation-ids';
import { objectIds } from '@engine/world/config/object-ids';

export interface AgilityObstacleOffset {
    x: number;
    y: number;
    level?: number;
}

export interface AgilityObstacleDefinition {
    key: string;
    objectIds: number[];
    options: string[];
    level: number;
    experience: number;
    animation: number;
    offset: AgilityObstacleOffset;
    message: string;
    course?: {
        key: string;
        step: number;
    };
}

export interface AgilityCourseObjectSpawn {
    objectId: number;
    offset: AgilityObstacleOffset;
    type?: number;
    orientation?: number;
}

export interface AgilityCourseDefinition {
    key: string;
    name: string;
    lapBonusExperience: number;
    completionMessage: string;
    spawns: AgilityCourseObjectSpawn[];
}

export interface AgilityCourseProgress {
    courseKey: string;
    nextStep: number;
    laps: number;
}

export interface AgilityCourseAdvance {
    progress: AgilityCourseProgress;
    completedLap: boolean;
    lapBonusExperience: number;
    message: string | null;
}

export const DEBUG_ROOFTOP_COURSE_KEY = 'debug-rooftop';

export const AGILITY_OBSTACLES: AgilityObstacleDefinition[] = [
    {
        key: 'debug-fence-jump',
        objectIds: [objectIds.shortCuts.fenceNearKharidCows],
        options: ['jump-over'],
        level: 1,
        experience: 3,
        animation: animationIds.walk,
        offset: { x: 0, y: 2 },
        message: 'You jump over the fence.',
    },
    {
        key: 'debug-stile-climb',
        objectIds: [objectIds.shortCuts.stile],
        options: ['climb-over'],
        level: 1,
        experience: 2,
        animation: animationIds.climbLadder,
        offset: { x: 1, y: 0 },
        message: 'You climb over the stile.',
    },
    {
        key: 'debug-mine-cart-climb',
        objectIds: [4918],
        options: ['climb over'],
        level: 1,
        experience: 5,
        animation: animationIds.climbLadder,
        offset: { x: 1, y: 0 },
        message: 'You climb over the mine cart.',
    },
    {
        key: 'debug-rooftop-wall',
        objectIds: [1947, 1948],
        options: ['climb-over'],
        level: 1,
        experience: 8,
        animation: animationIds.climbLadder,
        offset: { x: 0, y: 2, level: 1 },
        message: 'You climb onto the rooftop course.',
        course: { key: DEBUG_ROOFTOP_COURSE_KEY, step: 0 },
    },
    {
        key: 'debug-rooftop-log',
        objectIds: [2294, 2295, 2296, 2297],
        options: ['walk-across'],
        level: 1,
        experience: 8,
        animation: animationIds.walk,
        offset: { x: 3, y: 0 },
        message: 'You cross the rooftop log.',
        course: { key: DEBUG_ROOFTOP_COURSE_KEY, step: 1 },
    },
    {
        key: 'debug-rooftop-rope',
        objectIds: [2312],
        options: ['walk-on'],
        level: 1,
        experience: 10,
        animation: animationIds.walk,
        offset: { x: 0, y: 3 },
        message: 'You keep your balance across the rope.',
        course: { key: DEBUG_ROOFTOP_COURSE_KEY, step: 2 },
    },
    {
        key: 'debug-rooftop-ledge',
        objectIds: [2301, 2302, 2303],
        options: ['walk-across'],
        level: 1,
        experience: 10,
        animation: animationIds.walk,
        offset: { x: -3, y: 0 },
        message: 'You edge across the rooftop ledge.',
        course: { key: DEBUG_ROOFTOP_COURSE_KEY, step: 3 },
    },
    {
        key: 'debug-rooftop-branch',
        objectIds: [2314, 2315],
        options: ['climb-down'],
        level: 1,
        experience: 8,
        animation: animationIds.climbLadder,
        offset: { x: 0, y: -3, level: -1 },
        message: 'You climb down from the rooftop course.',
        course: { key: DEBUG_ROOFTOP_COURSE_KEY, step: 4 },
    },
];

export const AGILITY_COURSES: AgilityCourseDefinition[] = [
    {
        key: DEBUG_ROOFTOP_COURSE_KEY,
        name: 'Debug Rooftop Course',
        lapBonusExperience: 20,
        completionMessage: 'You complete a rooftop agility lap.',
        spawns: [
            { objectId: 1947, offset: { x: 0, y: 1, level: 0 } },
            { objectId: 2294, offset: { x: 1, y: 2, level: 1 } },
            { objectId: 2312, offset: { x: 3, y: 3, level: 1 } },
            { objectId: 2301, offset: { x: 2, y: 5, level: 1 } },
            { objectId: 2314, offset: { x: 0, y: 4, level: 1 } },
        ],
    },
];

export const AGILITY_OBSTACLE_OBJECT_IDS = Array.from(new Set(AGILITY_OBSTACLES.flatMap(obstacle => obstacle.objectIds)));

export const AGILITY_OBSTACLE_OPTIONS = Array.from(new Set(AGILITY_OBSTACLES.flatMap(obstacle => obstacle.options)));

export function findAgilityObstacle(objectId: number, option: string): AgilityObstacleDefinition | null {
    const normalizedOption = option.toLowerCase();

    return (
        AGILITY_OBSTACLES.find(
            obstacle =>
                obstacle.objectIds.includes(objectId) && obstacle.options.some(candidate => candidate.toLowerCase() === normalizedOption),
        ) || null
    );
}

export function getAgilityCourse(courseKey: string): AgilityCourseDefinition | null {
    const normalizedCourseKey = courseKey.trim().toLowerCase();

    return AGILITY_COURSES.find(course => course.key === normalizedCourseKey) || null;
}

export function getCourseObstacleCount(courseKey: string): number {
    return AGILITY_OBSTACLES.filter(obstacle => obstacle.course?.key === courseKey).length;
}

export function readAgilityCourseProgress(value: unknown): AgilityCourseProgress | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }

    const { courseKey, nextStep, laps } = value as Partial<AgilityCourseProgress>;
    if (typeof courseKey !== 'string' || typeof nextStep !== 'number' || typeof laps !== 'number') {
        return null;
    }

    if (!Number.isFinite(nextStep) || !Number.isFinite(laps)) {
        return null;
    }

    return {
        courseKey,
        nextStep: Math.trunc(nextStep),
        laps: Math.trunc(laps),
    };
}

export function canUseCourseObstacle(obstacle: AgilityObstacleDefinition, progress: AgilityCourseProgress | null): boolean {
    if (!obstacle.course) {
        return true;
    }

    if (!progress || progress.courseKey !== obstacle.course.key) {
        return obstacle.course.step === 0;
    }

    return progress.nextStep === obstacle.course.step;
}

export function advanceCourseProgress(
    obstacle: AgilityObstacleDefinition,
    progress: AgilityCourseProgress | null,
): AgilityCourseAdvance | null {
    if (!obstacle.course) {
        return null;
    }

    const course = getAgilityCourse(obstacle.course.key);
    if (!course) {
        return null;
    }

    const obstacleCount = getCourseObstacleCount(course.key);
    const currentProgress = progress && progress.courseKey === course.key ? progress : { courseKey: course.key, nextStep: 0, laps: 0 };
    const completedLap = obstacle.course.step >= obstacleCount - 1;
    const laps = completedLap ? currentProgress.laps + 1 : currentProgress.laps;

    return {
        progress: {
            courseKey: course.key,
            nextStep: completedLap ? 0 : obstacle.course.step + 1,
            laps,
        },
        completedLap,
        lapBonusExperience: completedLap ? course.lapBonusExperience : 0,
        message: completedLap ? course.completionMessage : null,
    };
}
