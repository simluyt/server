import { findContentCacheKeys } from './content-cache';

describe('content cache selection', () => {
    it('selects compiled plugins when the repository directory is named server', () => {
        const pluginPath = '/workspace/server/dist/plugins/commands/dev-scenario-command.plugin.js';

        expect(
            findContentCacheKeys([
                { key: pluginPath, path: pluginPath },
                { key: '/workspace/server/node_modules/library/index.js', path: '/workspace/server/node_modules/library/index.js' },
                { key: '/workspace/server/dist/engine/world.js', path: '/workspace/server/dist/engine/world.js' },
            ]),
        ).toEqual([pluginPath]);
    });
});
