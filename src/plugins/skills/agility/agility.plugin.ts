import type { objectInteractionActionHandler } from '@engine/action/pipe/object-interaction.action';
import { Skill } from '@engine/world/actor/skills';
import { Position } from '@engine/world/position';
import { AGILITY_OBSTACLE_OBJECT_IDS, AGILITY_OBSTACLE_OPTIONS, findAgilityObstacle } from './agility-course-data';

const action: objectInteractionActionHandler = details => {
    const obstacle = findAgilityObstacle(details.object.objectId, details.option);

    if (!obstacle) {
        return;
    }

    if (!details.player.skills.hasLevel(Skill.AGILITY, obstacle.level)) {
        details.player.sendMessage(`You need an Agility level of ${obstacle.level} to use this obstacle.`);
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
    ],
};
