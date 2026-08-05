import type { commandActionHandler } from '@engine/action/pipe/player-command.action';
import { widgets } from '@engine/config/config-handler';
import type { Player } from '@engine/world/actor/player/player';
import { Position } from '@engine/world/position';
import type { LandscapeObject } from '@runejs/filestore';
import { DEV_SPOTS_METADATA_KEY, normalizeSpotName, readDevPosition } from './dev-position-data';
import {
    BEFORE_DEVLOAD_SNAPSHOT_NAME,
    DEV_SCENARIOS,
    DEV_SNAPSHOTS_METADATA_KEY,
    type DevPlayerSnapshot,
    type DevScenarioDefinition,
    MAX_DEV_SNAPSHOTS,
    cloneDevState,
    findDevScenario,
    readDevSnapshots,
    resolveDevScenarioPosition,
} from './dev-scenario-data';

const DEV_SCENARIO_SCENERY_KEY = 'devScenarioScenery';

function snapshotPlayer(player: Player): DevPlayerSnapshot {
    const savedMetadata = cloneDevState(
        Object.fromEntries(Object.entries(player.savedMetadata).filter(([key]) => key !== DEV_SNAPSHOTS_METADATA_KEY)),
    );

    return {
        version: 1,
        position: { x: player.position.x, y: player.position.y, level: player.position.level },
        inventory: cloneDevState(player.inventory.items),
        equipment: cloneDevState(player.equipment.items),
        skills: cloneDevState(player.skills.values),
        savedMetadata,
        sessionMetadata: cloneDevState(player.sessionMetadata),
    };
}

function getSnapshots(player: Player): Record<string, DevPlayerSnapshot> {
    const snapshots = readDevSnapshots(player.savedMetadata[DEV_SNAPSHOTS_METADATA_KEY]);
    player.savedMetadata[DEV_SNAPSHOTS_METADATA_KEY] = snapshots;
    return snapshots;
}

function storeSnapshot(player: Player, name: string, snapshot: DevPlayerSnapshot): void {
    const snapshots = getSnapshots(player);
    if (!snapshots[name] && Object.keys(snapshots).length >= MAX_DEV_SNAPSHOTS) {
        const oldestName = Object.keys(snapshots)[0];
        delete snapshots[oldestName];
    }
    snapshots[name] = snapshot;
    player.save();
}

function clearScenarioScenery(player: Player): void {
    const scenery = player.metadata[DEV_SCENARIO_SCENERY_KEY] as LandscapeObject[] | undefined;
    if (!Array.isArray(scenery)) {
        return;
    }

    scenery.forEach(object => player.instance.despawnGameObject(object));
    const scenerySet = new Set(scenery);
    player.metadata.spawnedScenery = player.metadata.spawnedScenery?.filter(object => !scenerySet.has(object)) || [];
    delete player.metadata[DEV_SCENARIO_SCENERY_KEY];
}

function syncPlayerState(player: Player): void {
    player.outgoingPackets.sendUpdateAllWidgetItems(widgets.inventory, player.inventory);
    player.equipmentChanged();
    player.skills.values.forEach((skill, index) => player.outgoingPackets.updateSkill(index, player.skills.getLevel(index), skill.exp));
}

function restoreSnapshot(player: Player, snapshot: DevPlayerSnapshot): void {
    const snapshots = getSnapshots(player);
    clearScenarioScenery(player);

    player.teleport(new Position(snapshot.position.x, snapshot.position.y, snapshot.position.level));
    player.inventory.setAll(cloneDevState(snapshot.inventory));
    player.equipment.setAll(cloneDevState(snapshot.equipment));
    player.skills.values = cloneDevState(snapshot.skills);
    player.savedMetadata = { ...cloneDevState(snapshot.savedMetadata), [DEV_SNAPSHOTS_METADATA_KEY]: snapshots };
    player.sessionMetadata = cloneDevState(snapshot.sessionMetadata);
    syncPlayerState(player);
    player.save();
}

function resolveScenarioPosition(player: Player, scenario: DevScenarioDefinition, x: number, y: number, level: number): Position {
    const spots = player.savedMetadata[DEV_SPOTS_METADATA_KEY];
    const savedPosition = spots && typeof spots === 'object' && !Array.isArray(spots) ? readDevPosition(spots[scenario.key]) : null;
    const resolved = resolveDevScenarioPosition(
        scenario,
        { x: player.position.x, y: player.position.y, level: player.position.level },
        savedPosition,
        x >= 0 && y >= 0 ? { x: Math.trunc(x), y: Math.trunc(y), level: level >= 0 ? Math.trunc(level) : player.position.level } : null,
    );
    return new Position(resolved.x, resolved.y, resolved.level);
}

function spawnScenarioScenery(player: Player, scenario: DevScenarioDefinition, base: Position): LandscapeObject[] {
    const scenery = scenario.spawns.map(spawn => ({
        objectId: spawn.objectId,
        x: base.x + spawn.x,
        y: base.y + spawn.y,
        level: base.level + spawn.level,
        type: spawn.type,
        orientation: spawn.orientation,
    }));

    scenery.forEach(object => player.instance.spawnGameObject(object));
    player.metadata[DEV_SCENARIO_SCENERY_KEY] = scenery;
    player.metadata.spawnedScenery = [...(player.metadata.spawnedScenery || []), ...scenery];
    player.metadata.lastSpawnedScenery = scenery[scenery.length - 1];
    return scenery;
}

function loadScenario(player: Player, scenario: DevScenarioDefinition, position: Position): number {
    storeSnapshot(player, BEFORE_DEVLOAD_SNAPSHOT_NAME, snapshotPlayer(player));
    clearScenarioScenery(player);
    player.teleport(position);

    player.inventory.setAll(Array.from({ length: player.inventory.size }, () => null));
    scenario.inventory.forEach(item => player.inventory.add(cloneDevState(item)));

    for (const requirement of scenario.skills) {
        const exp = player.skills.getExpForLevel(requirement.level);
        player.skills.setExp(requirement.skill, exp);
        player.skills.setLevel(requirement.skill, requirement.level);
    }

    Object.assign(player.savedMetadata, cloneDevState(scenario.savedMetadata));
    Object.assign(player.sessionMetadata, cloneDevState(scenario.sessionMetadata));
    const scenery = spawnScenarioScenery(player, scenario, position);
    syncPlayerState(player);
    player.save();
    return scenery.length;
}

const loadScenarioAction: commandActionHandler = details => {
    const scenario = findDevScenario(details.args.scenario);
    if (!scenario) {
        const names = DEV_SCENARIOS.map(candidate => candidate.key).join(', ');
        details.player.sendLogMessage(`Unknown dev scenario. Available: ${names}.`, details.isConsole);
        return;
    }

    const position = resolveScenarioPosition(
        details.player,
        scenario,
        details.args.x as number,
        details.args.y as number,
        details.args.level as number,
    );
    const sceneryCount = loadScenario(details.player, scenario, position);
    details.player.sendLogMessage(
        `Loaded ${scenario.name} at ${position.x}, ${position.y}, ${position.level} with ${sceneryCount} objects.`,
        details.isConsole,
    );
};

const saveSnapshotAction: commandActionHandler = details => {
    const name = normalizeSpotName(details.args.name);
    storeSnapshot(details.player, name, snapshotPlayer(details.player));
    details.player.sendLogMessage(`Saved dev player snapshot "${name}".`, details.isConsole);
};

const restoreSnapshotAction: commandActionHandler = details => {
    const name = normalizeSpotName(details.args.name);
    const snapshot = getSnapshots(details.player)[name];
    if (!snapshot) {
        details.player.sendLogMessage(`No dev player snapshot named "${name}" is saved.`, details.isConsole);
        return;
    }

    restoreSnapshot(details.player, snapshot);
    details.player.sendLogMessage(`Restored dev player snapshot "${name}".`, details.isConsole);
};

const listSnapshotsAction: commandActionHandler = details => {
    const names = Object.keys(getSnapshots(details.player)).sort();
    details.player.sendLogMessage(
        names.length ? `Dev player snapshots: ${names.join(', ')}.` : 'No dev player snapshots are saved.',
        details.isConsole,
    );
};

const deleteSnapshotAction: commandActionHandler = details => {
    const name = normalizeSpotName(details.args.name);
    const snapshots = getSnapshots(details.player);
    if (!snapshots[name]) {
        details.player.sendLogMessage(`No dev player snapshot named "${name}" is saved.`, details.isConsole);
        return;
    }

    delete snapshots[name];
    details.player.save();
    details.player.sendLogMessage(`Deleted dev player snapshot "${name}".`, details.isConsole);
};

const listScenariosAction: commandActionHandler = details => {
    details.player.sendLogMessage(`Dev scenarios: ${DEV_SCENARIOS.map(scenario => scenario.key).join(', ')}.`, details.isConsole);
};

export default {
    pluginId: 'rs:dev_scenario_commands',
    hooks: [
        {
            type: 'player_command',
            commands: ['devload', 'loadscenario'],
            args: [
                { name: 'scenario', type: 'string' },
                { name: 'x', type: 'number', defaultValue: -1 },
                { name: 'y', type: 'number', defaultValue: -1 },
                { name: 'level', type: 'number', defaultValue: -1 },
            ],
            handler: loadScenarioAction,
        },
        {
            type: 'player_command',
            commands: ['devsave', 'devsnapshot'],
            args: [{ name: 'name', type: 'string', defaultValue: 'default' }],
            handler: saveSnapshotAction,
        },
        {
            type: 'player_command',
            commands: ['devrestore', 'restoredevsnapshot'],
            args: [{ name: 'name', type: 'string', defaultValue: BEFORE_DEVLOAD_SNAPSHOT_NAME }],
            handler: restoreSnapshotAction,
        },
        {
            type: 'player_command',
            commands: ['devsnapshots', 'devstates'],
            handler: listSnapshotsAction,
        },
        {
            type: 'player_command',
            commands: ['devdelsnapshot', 'deletedevsnapshot'],
            args: [{ name: 'name', type: 'string', defaultValue: 'default' }],
            handler: deleteSnapshotAction,
        },
        {
            type: 'player_command',
            commands: ['devscenarios'],
            handler: listScenariosAction,
        },
    ],
};
