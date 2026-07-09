import type { objectInteractionActionHandler } from '@engine/action/pipe/object-interaction.action';
import type { commandActionHandler } from '@engine/action/pipe/player-command.action';
import { Skill } from '@engine/world/actor/skills';
import { Position } from '@engine/world/position';
import type { LandscapeObject } from '@runejs/filestore';
import {
    advanceCourseProgress,
    AGILITY_OBSTACLE_OBJECT_IDS,
    AGILITY_OBSTACLE_OPTIONS,
    canUseCourseObstacle,
    DEBUG_ROOFTOP_COURSE_KEY,
    findAgilityObstacle,
    getAgilityCourse,
    readAgilityCourseProgress,
} from './agility-course-data';

const AGILITY_COURSE_PROGRESS_KEY = 'agilityCourseProgress';
const DEFAULT_OBJECT_TYPE = 10;
const DEFAULT_OBJECT_ORIENTATION = 0;

const courseProgressMessage = (courseKey: string, nextStep: number, laps: number): string =>
    `${courseKey}: next step ${nextStep}, laps ${laps}.`;

const action: objectInteractionActionHandler = details => {
    const obstacle = findAgilityObstacle(details.object.objectId, details.option);

    if (!obstacle) {
        return;
    }

    if (!details.player.skills.hasLevel(Skill.AGILITY, obstacle.level)) {
        details.player.sendMessage(`You need an Agility level of ${obstacle.level} to use this obstacle.`);
        return;
    }

    const progress = readAgilityCourseProgress(details.player.sessionMetadata[AGILITY_COURSE_PROGRESS_KEY]);
    if (!canUseCourseObstacle(obstacle, progress)) {
        const nextStep = progress && progress.courseKey === obstacle.course?.key ? progress.nextStep : 0;
        details.player.sendMessage(`You need to use course step ${nextStep} next.`);
        return;
    }

    const targetPosition = new Position(
        details.player.position.x + obstacle.offset.x,
        details.player.position.y + obstacle.offset.y,
        details.player.position.level + (obstacle.offset.level || 0),
    );

    details.player.face(details.position);
    details.player.playAnimation(obstacle.animation);
    details.player.teleport(targetPosition);
    details.player.skills.addExp(Skill.AGILITY, obstacle.experience);
    details.player.sessionMetadata.lastAgilityObstacle = obstacle.key;
    details.player.sendMessage(obstacle.message);

    const courseAdvance = advanceCourseProgress(obstacle, progress);
    if (!courseAdvance) {
        return;
    }

    details.player.sessionMetadata[AGILITY_COURSE_PROGRESS_KEY] = courseAdvance.progress;

    if (courseAdvance.completedLap) {
        details.player.skills.addExp(Skill.AGILITY, courseAdvance.lapBonusExperience);
    }

    if (courseAdvance.message) {
        details.player.sendMessage(courseAdvance.message);
    }
};

const spawnCourseAction: commandActionHandler = details => {
    const courseKey = ((details.args.courseKey as string) || DEBUG_ROOFTOP_COURSE_KEY).trim().toLowerCase();
    const course = getAgilityCourse(courseKey);

    if (!course) {
        details.player.sendLogMessage(`Unknown agility course: ${courseKey}.`, details.isConsole);
        return;
    }

    const base = details.player.position;
    const spawnedObjects = course.spawns.map(spawn => {
        const object: LandscapeObject = {
            objectId: spawn.objectId,
            x: base.x + spawn.offset.x,
            y: base.y + spawn.offset.y,
            level: base.level + (spawn.offset.level || 0),
            type: spawn.type || DEFAULT_OBJECT_TYPE,
            orientation: spawn.orientation || DEFAULT_OBJECT_ORIENTATION,
        };

        details.player.instance.spawnGameObject(object);
        return object;
    });

    if (!details.player.metadata.spawnedScenery) {
        details.player.metadata.spawnedScenery = [];
    }

    details.player.metadata.spawnedScenery.push(...spawnedObjects);
    details.player.metadata.lastSpawnedScenery = spawnedObjects[spawnedObjects.length - 1];
    details.player.sessionMetadata[AGILITY_COURSE_PROGRESS_KEY] = { courseKey: course.key, nextStep: 0, laps: 0 };

    details.player.sendLogMessage(
        `Spawned ${course.name} with ${spawnedObjects.length} objects. Start at course step 0.`,
        details.isConsole,
    );
};

const resetCourseAction: commandActionHandler = details => {
    delete details.player.sessionMetadata[AGILITY_COURSE_PROGRESS_KEY];
    details.player.sendLogMessage('Reset agility course progress.', details.isConsole);
};

const courseStateAction: commandActionHandler = details => {
    const progress = readAgilityCourseProgress(details.player.sessionMetadata[AGILITY_COURSE_PROGRESS_KEY]);

    if (!progress) {
        details.player.sendLogMessage('No agility course progress is active.', details.isConsole);
        return;
    }

    details.player.sendLogMessage(courseProgressMessage(progress.courseKey, progress.nextStep, progress.laps), details.isConsole);
};

export default {
    pluginId: 'rs:agility_testing',
    hooks: [
        {
            type: 'object_interaction',
            objectIds: AGILITY_OBSTACLE_OBJECT_IDS,
            options: AGILITY_OBSTACLE_OPTIONS,
            walkTo: true,
            handler: action,
        },
        {
            type: 'player_command',
            commands: ['agilitycourse', 'roofcourse', 'rooftopcourse'],
            args: [{ name: 'courseKey', type: 'string', defaultValue: DEBUG_ROOFTOP_COURSE_KEY }],
            handler: spawnCourseAction,
        },
        {
            type: 'player_command',
            commands: ['agilityreset', 'roofreset', 'rooftopreset'],
            handler: resetCourseAction,
        },
        {
            type: 'player_command',
            commands: ['agilitystate', 'roofstate', 'rooftopstate'],
            handler: courseStateAction,
        },
    ],
};
