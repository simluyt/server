import type { objectInteractionActionHandler } from '@engine/action/pipe/object-interaction.action';
import type { commandActionHandler } from '@engine/action/pipe/player-command.action';
import type { Player } from '@engine/world/actor/player/player';
import { Skill } from '@engine/world/actor/skills';
import { getBestPickaxe } from '@engine/world/config/harvest-tool';
import {
    clampMotherlodeActionCount,
    MOTHERLODE_MINE_EXPERIENCE,
    MOTHERLODE_PAY_DIRT_ITEM_ID,
    MOTHERLODE_REQUIRED_MINING_LEVEL,
    MOTHERLODE_VEIN_OBJECT_IDS,
    MOTHERLODE_WASH_EXPERIENCE,
    MOTHERLODE_WASHER_OBJECT_IDS,
    rollMotherlodeReward,
} from './motherlode-data';

const BRONZE_PICKAXE_ITEM_ID = 1265;
const MAX_COMMAND_ITERATIONS = 28;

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

const washPayDirt = (player: Player, requestedAmount: number): number => {
    const payDirtCount = player.inventory.amount(MOTHERLODE_PAY_DIRT_ITEM_ID);
    const amount = clampMotherlodeActionCount(requestedAmount, Math.min(payDirtCount, MAX_COMMAND_ITERATIONS));
    let washed = 0;

    for (let i = 0; i < amount; i++) {
        if (player.removeFirstItem(MOTHERLODE_PAY_DIRT_ITEM_ID) === -1) {
            break;
        }

        const reward = rollMotherlodeReward(player.skills.getLevel(Skill.MINING, true));
        player.giveItem(reward);
        player.skills.addExp(Skill.MINING, MOTHERLODE_WASH_EXPERIENCE);
        washed++;
    }

    if (washed === 0) {
        player.sendMessage('You have no pay-dirt to wash.');
        return 0;
    }

    player.sendMessage(`You wash ${washed} pay-dirt${washed === 1 ? '' : 's'} into ore.`);
    return washed;
};

const mineCommandAction: commandActionHandler = details => {
    const requestedAmount = details.args.amount as number;
    const mined = minePayDirt(details.player, requestedAmount);

    details.player.sendLogMessage(`Motherlode mined: ${mined}.`, details.isConsole);
};

const washCommandAction: commandActionHandler = details => {
    const requestedAmount = details.args.amount as number;
    const washed = washPayDirt(details.player, requestedAmount);

    details.player.sendLogMessage(`Motherlode washed: ${washed}.`, details.isConsole);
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

    details.player.sendLogMessage(`Motherlode pay-dirt in inventory: ${payDirtCount}.`, details.isConsole);
};

const mineObjectAction: objectInteractionActionHandler = details => {
    details.player.face(details.position);
    minePayDirt(details.player, 1);
};

const washObjectAction: objectInteractionActionHandler = details => {
    details.player.face(details.position);
    washPayDirt(details.player, MAX_COMMAND_ITERATIONS);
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
            type: 'player_command',
            commands: ['mlmine', 'motherlodemine'],
            args: [{ name: 'amount', type: 'number', defaultValue: 1 }],
            handler: mineCommandAction,
        },
        {
            type: 'player_command',
            commands: ['mlwash', 'motherlodewash'],
            args: [{ name: 'amount', type: 'number', defaultValue: MAX_COMMAND_ITERATIONS }],
            handler: washCommandAction,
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
    ],
};
