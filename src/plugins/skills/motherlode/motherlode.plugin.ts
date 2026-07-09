import type { objectInteractionActionHandler } from '@engine/action/pipe/object-interaction.action';
import type { commandActionHandler } from '@engine/action/pipe/player-command.action';
import type { Player } from '@engine/world/actor/player/player';
import { Skill } from '@engine/world/actor/skills';
import { getBestPickaxe } from '@engine/world/config/harvest-tool';
import type { LandscapeObject } from '@runejs/filestore';
import {
    clampMotherlodeActionCount,
    collectMotherlodeOres,
    countMotherlodeSackOres,
    createMotherlodeState,
    depositMotherlodePayDirt,
    MOTHERLODE_AREA_SPAWNS,
    MOTHERLODE_HOPPER_CAPACITY,
    MOTHERLODE_MINE_EXPERIENCE,
    MOTHERLODE_PAY_DIRT_ITEM_ID,
    MOTHERLODE_REQUIRED_MINING_LEVEL,
    MOTHERLODE_SACK_CAPACITY,
    MOTHERLODE_SACK_OBJECT_IDS,
    MOTHERLODE_VEIN_OBJECT_IDS,
    MOTHERLODE_WASH_EXPERIENCE,
    MOTHERLODE_WASHER_OBJECT_IDS,
    processMotherlodePayDirt,
    readMotherlodeState,
    type MotherlodeState,
} from './motherlode-data';

const BRONZE_PICKAXE_ITEM_ID = 1265;
const MAX_COMMAND_ITERATIONS = 28;
const MOTHERLODE_STATE_KEY = 'motherlode';

const getMotherlodeState = (player: Player): MotherlodeState => {
    const state = readMotherlodeState(player.savedMetadata[MOTHERLODE_STATE_KEY]);
    player.savedMetadata[MOTHERLODE_STATE_KEY] = state;
    return state;
};

const setMotherlodeState = (player: Player, state: MotherlodeState): void => {
    player.savedMetadata[MOTHERLODE_STATE_KEY] = readMotherlodeState(state);
    player.save();
};

const hasMotherlodeRequirements = (player: Player): boolean => {
    if (!player.skills.hasLevel(Skill.MINING, MOTHERLODE_REQUIRED_MINING_LEVEL)) {
        player.sendMessage(`You need a Mining level of ${MOTHERLODE_REQUIRED_MINING_LEVEL} to mine pay-dirt.`);
        return false;
    }

    const tool = getBestPickaxe(player);
    if (!tool) {
        player.sendMessage('You need a pickaxe to mine pay-dirt.');
        return false;
    }

    player.playAnimation(tool.animation);
    return true;
};

const minePayDirt = (player: Player, requestedAmount: number): number => {
    if (!hasMotherlodeRequirements(player)) {
        return 0;
    }

    const amount = clampMotherlodeActionCount(requestedAmount, Math.min(player.inventory.getOpenSlotCount(), MAX_COMMAND_ITERATIONS));
    let mined = 0;

    for (let i = 0; i < amount; i++) {
        if (!player.giveItem(MOTHERLODE_PAY_DIRT_ITEM_ID)) {
            break;
        }

        player.skills.addExp(Skill.MINING, MOTHERLODE_MINE_EXPERIENCE);
        mined++;
    }

    if (mined === 0) {
        player.sendMessage('You do not have enough inventory space for pay-dirt.');
        return 0;
    }

    player.sendMessage(`You mine ${mined} pay-dirt${mined === 1 ? '' : 's'}.`);
    return mined;
};

const depositPayDirt = (player: Player, requestedAmount: number): number => {
    const state = getMotherlodeState(player);
    const payDirtCount = player.inventory.amount(MOTHERLODE_PAY_DIRT_ITEM_ID);
    const result = depositMotherlodePayDirt(state, requestedAmount, payDirtCount);

    for (let i = 0; i < result.deposited; i++) {
        if (player.removeFirstItem(MOTHERLODE_PAY_DIRT_ITEM_ID) === -1) {
            break;
        }
    }

    setMotherlodeState(player, result.state);

    if (result.deposited === 0) {
        if (payDirtCount === 0) {
            player.sendMessage('You have no pay-dirt to deposit.');
        } else {
            player.sendMessage('The hopper is full.');
        }
        return 0;
    }

    player.sendMessage(`You deposit ${result.deposited} pay-dirt${result.deposited === 1 ? '' : 's'} into the hopper.`);
    return result.deposited;
};

const processHopper = (player: Player, requestedAmount: number): number => {
    const state = getMotherlodeState(player);
    const result = processMotherlodePayDirt(state, player.skills.getLevel(Skill.MINING, true), requestedAmount);

    setMotherlodeState(player, result.state);

    if (result.processed === 0) {
        if (state.hopperPayDirt === 0) {
            player.sendMessage('There is no pay-dirt in the hopper.');
        } else {
            player.sendMessage('The ore sack is full.');
        }
        return 0;
    }

    player.skills.addExp(Skill.MINING, MOTHERLODE_WASH_EXPERIENCE * result.processed);
    player.sendMessage(`The hopper washes ${result.processed} pay-dirt${result.processed === 1 ? '' : 's'} into the ore sack.`);
    return result.processed;
};

const collectSack = (player: Player): number => {
    const state = getMotherlodeState(player);
    const result = collectMotherlodeOres(state, player.inventory.getOpenSlotCount());

    for (const itemId of result.collected) {
        player.giveItem(itemId);
    }

    setMotherlodeState(player, result.state);

    if (result.collected.length === 0) {
        if (countMotherlodeSackOres(state) === 0) {
            player.sendMessage('The ore sack is empty.');
        } else {
            player.sendMessage('You need more inventory space to collect from the ore sack.');
        }
        return 0;
    }

    player.sendMessage(`You collect ${result.collected.length} ore${result.collected.length === 1 ? '' : 's'} from the sack.`);
    return result.collected.length;
};

const operateHopper = (player: Player): void => {
    const deposited = player.inventory.amount(MOTHERLODE_PAY_DIRT_ITEM_ID) > 0 ? depositPayDirt(player, MAX_COMMAND_ITERATIONS) : 0;
    const processed = processHopper(player, MAX_COMMAND_ITERATIONS);

    if (deposited === 0 && processed === 0) {
        return;
    }
};

const mineCommandAction: commandActionHandler = details => {
    const requestedAmount = details.args.amount as number;
    const mined = minePayDirt(details.player, requestedAmount);

    details.player.sendLogMessage(`Motherlode mined: ${mined}.`, details.isConsole);
};

const washCommandAction: commandActionHandler = details => {
    const requestedAmount = details.args.amount as number;
    const washed = processHopper(details.player, requestedAmount);

    details.player.sendLogMessage(`Motherlode washed: ${washed}.`, details.isConsole);
};

const depositCommandAction: commandActionHandler = details => {
    const requestedAmount = details.args.amount as number;
    const deposited = depositPayDirt(details.player, requestedAmount);

    details.player.sendLogMessage(`Motherlode deposited: ${deposited}.`, details.isConsole);
};

const collectCommandAction: commandActionHandler = details => {
    const collected = collectSack(details.player);

    details.player.sendLogMessage(`Motherlode collected: ${collected}.`, details.isConsole);
};

const kitCommandAction: commandActionHandler = details => {
    if (details.player.inventory.has(BRONZE_PICKAXE_ITEM_ID)) {
        details.player.sendLogMessage('You already have a bronze pickaxe.', details.isConsole);
        return;
    }

    if (!details.player.giveItem(BRONZE_PICKAXE_ITEM_ID)) {
        details.player.sendLogMessage('You need one free inventory slot for a bronze pickaxe.', details.isConsole);
        return;
    }

    details.player.sendLogMessage('Added a bronze pickaxe for Motherlode testing.', details.isConsole);
};

const stateCommandAction: commandActionHandler = details => {
    const payDirtCount = details.player.inventory.amount(MOTHERLODE_PAY_DIRT_ITEM_ID);
    const state = getMotherlodeState(details.player);
    const sackOreCount = countMotherlodeSackOres(state);

    details.player.sendLogMessage(
        `Motherlode: inventory pay-dirt ${payDirtCount}, hopper ${state.hopperPayDirt}/${MOTHERLODE_HOPPER_CAPACITY}, ` +
            `sack ${sackOreCount}/${MOTHERLODE_SACK_CAPACITY}.`,
        details.isConsole,
    );
};

const resetCommandAction: commandActionHandler = details => {
    setMotherlodeState(details.player, createMotherlodeState());
    details.player.sendLogMessage('Reset Motherlode hopper and sack state.', details.isConsole);
};

const spawnAreaCommandAction: commandActionHandler = details => {
    const base = details.player.position;
    const spawnedObjects = MOTHERLODE_AREA_SPAWNS.map(spawn => {
        const object: LandscapeObject = {
            objectId: spawn.objectId,
            x: base.x + spawn.x,
            y: base.y + spawn.y,
            level: base.level + spawn.level,
            type: spawn.type,
            orientation: spawn.orientation,
        };

        details.player.instance.spawnGameObject(object);
        return object;
    });

    if (!details.player.metadata.spawnedScenery) {
        details.player.metadata.spawnedScenery = [];
    }

    details.player.metadata.spawnedScenery.push(...spawnedObjects);
    details.player.metadata.lastSpawnedScenery = spawnedObjects[spawnedObjects.length - 1];
    setMotherlodeState(details.player, createMotherlodeState());

    details.player.sendLogMessage(`Spawned Motherlode test area with ${spawnedObjects.length} objects.`, details.isConsole);
};

const mineObjectAction: objectInteractionActionHandler = details => {
    details.player.face(details.position);
    minePayDirt(details.player, 1);
};

const washObjectAction: objectInteractionActionHandler = details => {
    if (details.cacheOriginal) {
        details.player.sendMessage('This hopper is not connected to a Motherlode test area.');
        return;
    }

    details.player.face(details.position);
    operateHopper(details.player);
};

const collectObjectAction: objectInteractionActionHandler = details => {
    if (details.cacheOriginal) {
        details.player.sendMessage('This sack is not connected to a Motherlode test area.');
        return;
    }

    details.player.face(details.position);
    collectSack(details.player);
};

const prospectObjectAction: objectInteractionActionHandler = details => {
    details.player.sendMessage('This mineral vein contains loose pay-dirt.');
};

export default {
    pluginId: 'rs:motherlode_testing',
    hooks: [
        {
            type: 'object_interaction',
            objectIds: MOTHERLODE_VEIN_OBJECT_IDS,
            options: ['mine'],
            walkTo: true,
            handler: mineObjectAction,
        },
        {
            type: 'object_interaction',
            objectIds: MOTHERLODE_VEIN_OBJECT_IDS,
            options: ['prospect'],
            walkTo: true,
            handler: prospectObjectAction,
        },
        {
            type: 'object_interaction',
            objectIds: MOTHERLODE_WASHER_OBJECT_IDS,
            options: ['operate'],
            walkTo: true,
            handler: washObjectAction,
        },
        {
            type: 'object_interaction',
            objectIds: MOTHERLODE_SACK_OBJECT_IDS,
            options: ['search'],
            walkTo: true,
            handler: collectObjectAction,
        },
        {
            type: 'player_command',
            commands: ['mlmine', 'motherlodemine'],
            args: [{ name: 'amount', type: 'number', defaultValue: 1 }],
            handler: mineCommandAction,
        },
        {
            type: 'player_command',
            commands: ['mldeposit', 'motherlodedeposit'],
            args: [{ name: 'amount', type: 'number', defaultValue: MAX_COMMAND_ITERATIONS }],
            handler: depositCommandAction,
        },
        {
            type: 'player_command',
            commands: ['mlwash', 'motherlodewash'],
            args: [{ name: 'amount', type: 'number', defaultValue: MAX_COMMAND_ITERATIONS }],
            handler: washCommandAction,
        },
        {
            type: 'player_command',
            commands: ['mlcollect', 'motherlodecollect'],
            handler: collectCommandAction,
        },
        {
            type: 'player_command',
            commands: ['mlkit', 'motherlodekit'],
            handler: kitCommandAction,
        },
        {
            type: 'player_command',
            commands: ['mlstate', 'motherlodestate'],
            handler: stateCommandAction,
        },
        {
            type: 'player_command',
            commands: ['mlreset', 'motherlodereset'],
            handler: resetCommandAction,
        },
        {
            type: 'player_command',
            commands: ['mlarea', 'motherlodearea'],
            handler: spawnAreaCommandAction,
        },
    ],
};
