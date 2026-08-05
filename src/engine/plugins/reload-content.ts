import { loadGameConfigurations } from '@engine/config/config-handler';
import { loadPackets } from '@engine/net/inbound-packet-handler';
import { findContentCacheKeys } from '@engine/plugins/content-cache';
import { loadPlugins } from '@engine/plugins/loader';
import type { Player } from '@engine/world/actor/player/player';
import { logger } from '@runejs/common';

export const reloadContentCommands = ['plugins', 'reload', 'content', 'hotload', 'refresh', 'restart', 'r'];

export const reloadContent = async (player: Player, isConsole: boolean = false) => {
    player.sendLogMessage(' ', isConsole);
    player.sendLogMessage('Deleting content cache...', isConsole);

    const pluginCache = findContentCacheKeys(
        Object.keys(require.cache).map(key => ({ key, path: require.cache[key]?.path })),
    );

    for (const key of pluginCache) {
        delete require.cache[key];
    }

    player.sendLogMessage(`Cleared ${pluginCache.length} compiled content modules.`, isConsole);

    try {
        player.sendLogMessage('Reloading plugins...', isConsole);
        await loadPlugins();
    } catch (error) {
        player.sendLogMessage('Error reloading content.', isConsole);
        logger.error(error);
    }

    try {
        player.sendLogMessage('Reloading configurations...', isConsole);
        await loadGameConfigurations();
    } catch (error) {
        player.sendLogMessage('Error reloading configurations.', isConsole);
        logger.error(error);
    }

    try {
        player.sendLogMessage('Reloading packets...', isConsole);
        await loadPackets();
    } catch (error) {
        player.sendLogMessage('Error reloading packets.', isConsole);
        logger.error(error);
    }

    player.sendLogMessage('Reload completed.', isConsole);
};
