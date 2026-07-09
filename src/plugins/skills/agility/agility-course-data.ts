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
}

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
