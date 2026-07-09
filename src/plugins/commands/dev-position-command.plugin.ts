import type { commandActionHandler } from '@engine/action/pipe/player-command.action';
import type { PlayerInitAction } from '@engine/action/pipe/player-init.action';
import type { Player } from '@engine/world/actor/player/player';
import { Position } from '@engine/world/position';
import {
    DEFAULT_SPOT_NAME,
    DEV_LOGIN_POSITION_METADATA_KEY,
    type DevPositionSnapshot,
    DEV_SPOTS_METADATA_KEY,
    normalizeSpotName,
    readDevPosition,
} from './dev-position-data';

const positionFromPlayer = (player: Player): DevPositionSnapshot => ({
    x: player.position.x,
    y: player.position.y,
    level: player.position.level,
});

const formatPosition = (position: DevPositionSnapshot): string => `${position.x}, ${position.y}, ${position.level}`;

const teleportToSnapshot = (player: Player, position: DevPositionSnapshot): void => {
    player.teleport(new Position(position.x, position.y, position.level));
};

const getSavedSpots = (player: Player): Record<string, DevPositionSnapshot> => {
    const rawSpots = player.savedMetadata[DEV_SPOTS_METADATA_KEY];
    const cleanedSpots: Record<string, DevPositionSnapshot> = {};

    if (rawSpots && typeof rawSpots === 'object' && !Array.isArray(rawSpots)) {
        Object.entries(rawSpots).forEach(([name, value]) => {
            const position = readDevPosition(value);
            if (position) {
                cleanedSpots[normalizeSpotName(name)] = position;
            }
        });
    }

    player.savedMetadata[DEV_SPOTS_METADATA_KEY] = cleanedSpots;
    return cleanedSpots;
};

const saveMetadata = (player: Player): void => {
    player.save();
};

const markSpotAction: commandActionHandler = details => {
    const { player, args } = details;
    const name = normalizeSpotName(args.name);
    const spots = getSavedSpots(player);
    const position = positionFromPlayer(player);

    spots[name] = position;
    saveMetadata(player);

    player.sendLogMessage(`Saved dev spot "${name}" at ${formatPosition(position)}.`, details.isConsole);
};

const goToSpotAction: commandActionHandler = details => {
    const { player, args } = details;
    const name = normalizeSpotName(args.name);
    const position = getSavedSpots(player)[name];

    if (!position) {
        player.sendLogMessage(`No dev spot named "${name}" is saved.`, details.isConsole);
        return;
    }

    teleportToSnapshot(player, position);
    player.sendLogMessage(`Loaded dev spot "${name}" at ${formatPosition(position)}.`, details.isConsole);
};

const deleteSpotAction: commandActionHandler = details => {
    const { player, args } = details;
    const name = normalizeSpotName(args.name);
    const spots = getSavedSpots(player);

    if (!spots[name]) {
        player.sendLogMessage(`No dev spot named "${name}" is saved.`, details.isConsole);
        return;
    }

    delete spots[name];
    saveMetadata(player);

    player.sendLogMessage(`Deleted dev spot "${name}".`, details.isConsole);
};

const listSpotsAction: commandActionHandler = details => {
    const spots = getSavedSpots(details.player);
    const names = Object.keys(spots).sort();

    if (names.length === 0) {
        details.player.sendLogMessage('No dev spots are saved.', details.isConsole);
        return;
    }

    names.forEach(name => {
        details.player.sendLogMessage(`${name}: ${formatPosition(spots[name])}`, details.isConsole);
    });
};

const setLoginSpotAction: commandActionHandler = details => {
    const position = positionFromPlayer(details.player);

    details.player.savedMetadata[DEV_LOGIN_POSITION_METADATA_KEY] = position;
    saveMetadata(details.player);

    details.player.sendLogMessage(`Set dev login spot to ${formatPosition(position)}.`, details.isConsole);
};

const setLoginSpotAtAction: commandActionHandler = details => {
    const position = {
        x: details.args.x as number,
        y: details.args.y as number,
        level: details.args.level as number,
    };

    details.player.savedMetadata[DEV_LOGIN_POSITION_METADATA_KEY] = position;
    saveMetadata(details.player);

    details.player.sendLogMessage(`Set dev login spot to ${formatPosition(position)}.`, details.isConsole);
};

const goToLoginSpotAction: commandActionHandler = details => {
    const position = readDevPosition(details.player.savedMetadata[DEV_LOGIN_POSITION_METADATA_KEY]);

    if (!position) {
        details.player.sendLogMessage('No dev login spot is saved.', details.isConsole);
        return;
    }

    teleportToSnapshot(details.player, position);
    details.player.sendLogMessage(`Loaded dev login spot at ${formatPosition(position)}.`, details.isConsole);
};

const clearLoginSpotAction: commandActionHandler = details => {
    if (!details.player.savedMetadata[DEV_LOGIN_POSITION_METADATA_KEY]) {
        details.player.sendLogMessage('No dev login spot is saved.', details.isConsole);
        return;
    }

    delete details.player.savedMetadata[DEV_LOGIN_POSITION_METADATA_KEY];
    saveMetadata(details.player);

    details.player.sendLogMessage('Cleared dev login spot.', details.isConsole);
};

const applyLoginSpotAction = ({ player }: PlayerInitAction): void => {
    const position = readDevPosition(player.savedMetadata[DEV_LOGIN_POSITION_METADATA_KEY]);

    if (!position) {
        return;
    }

    teleportToSnapshot(player, position);
    player.sendMessage(`Loaded dev login spot at ${formatPosition(position)}.`);
};

export default {
    pluginId: 'rs:dev_position_commands',
    hooks: [
        {
            type: 'player_init',
            handler: applyLoginSpotAction,
        },
        {
            type: 'player_command',
            commands: ['markspot', 'savespot', 'spotmark'],
            args: [{ name: 'name', type: 'string', defaultValue: DEFAULT_SPOT_NAME }],
            handler: markSpotAction,
        },
        {
            type: 'player_command',
            commands: ['spot', 'gotospot', 'loadspot'],
            args: [{ name: 'name', type: 'string', defaultValue: DEFAULT_SPOT_NAME }],
            handler: goToSpotAction,
        },
        {
            type: 'player_command',
            commands: ['delspot', 'deletespot', 'removespot'],
            args: [{ name: 'name', type: 'string', defaultValue: DEFAULT_SPOT_NAME }],
            handler: deleteSpotAction,
        },
        {
            type: 'player_command',
            commands: ['spots', 'listspots'],
            handler: listSpotsAction,
        },
        {
            type: 'player_command',
            commands: ['setloginspot', 'loginspot', 'devspawn', 'setdevspawn'],
            handler: setLoginSpotAction,
        },
        {
            type: 'player_command',
            commands: ['loginspotat', 'devspawnat'],
            args: [
                { name: 'x', type: 'number' },
                { name: 'y', type: 'number' },
                { name: 'level', type: 'number', defaultValue: 0 },
            ],
            handler: setLoginSpotAtAction,
        },
        {
            type: 'player_command',
            commands: ['gotologinspot', 'gotodevspawn'],
            handler: goToLoginSpotAction,
        },
        {
            type: 'player_command',
            commands: ['clearloginspot', 'cleardevspawn'],
            handler: clearLoginSpotAction,
        },
    ],
};
