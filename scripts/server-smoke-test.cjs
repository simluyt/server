const { spawn } = require('node:child_process');
const { existsSync, readFileSync } = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const yaml = require('js-yaml');

const ROOT = path.resolve(__dirname, '..');
const STARTUP_TIMEOUT_MS = 60_000;
const CONNECT_RETRY_MS = 250;
const SHUTDOWN_TIMEOUT_MS = 5_000;

const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

function loadServerConfig() {
    const candidates = [
        ['config/server-config.json', JSON.parse],
        ['config/server-config.yaml', yaml.load],
        ['config/server-config.example.json', JSON.parse],
        ['config/server-config.example.yaml', yaml.load],
    ];

    for (const [relativePath, parse] of candidates) {
        const filePath = path.join(ROOT, relativePath);
        if (existsSync(filePath)) {
            return parse(readFileSync(filePath, 'utf8'));
        }
    }

    throw new Error('No server configuration or example configuration was found.');
}

function startServer(name, argument, output) {
    const child = spawn(process.execPath, ['dist/server/runner.js', argument], {
        cwd: ROOT,
        env: { ...process.env, NODE_ENV: 'test' },
        stdio: ['ignore', 'pipe', 'pipe'],
    });

    const capture = chunk => {
        output.push(`[${name}] ${chunk.toString()}`);
        if (output.length > 100) {
            output.shift();
        }
    };

    child.stdout.on('data', capture);
    child.stderr.on('data', capture);
    return child;
}

function waitForPort(name, port, deadline) {
    return new Promise((resolve, reject) => {
        const attempt = () => {
            if (Date.now() >= deadline) {
                reject(new Error(`${name} server did not open port ${port} within ${STARTUP_TIMEOUT_MS / 1000}s.`));
                return;
            }

            let connected = false;
            const socket = net.createConnection({ host: '127.0.0.1', port });
            socket.setTimeout(1_000);
            socket.once('connect', () => {
                connected = true;
                socket.destroy();
                resolve();
            });
            socket.once('timeout', () => socket.destroy());
            socket.once('error', () => {});
            socket.once('close', () => {
                if (!connected) {
                    setTimeout(attempt, CONNECT_RETRY_MS);
                }
            });
        };

        attempt();
    });
}

function waitForUnexpectedExit(children) {
    return new Promise((_, reject) => {
        for (const { name, child } of children) {
            child.once('exit', (code, signal) => {
                reject(new Error(`${name} server exited during startup (code ${code}, signal ${signal ?? 'none'}).`));
            });
            child.once('error', error => reject(new Error(`${name} server failed to start: ${error.message}`)));
        }
    });
}

async function stopServers(children) {
    for (const { child } of children) {
        if (child.exitCode === null && child.signalCode === null) {
            child.kill('SIGTERM');
        }
    }

    const exited = Promise.all(
        children.map(
            ({ child }) =>
                new Promise(resolve => {
                    if (child.exitCode !== null || child.signalCode !== null) {
                        resolve();
                    } else {
                        child.once('exit', resolve);
                    }
                }),
        ),
    );

    const graceful = await Promise.race([exited.then(() => true), delay(SHUTDOWN_TIMEOUT_MS).then(() => false)]);
    if (!graceful) {
        for (const { child } of children) {
            if (child.exitCode === null && child.signalCode === null) {
                child.kill('SIGKILL');
            }
        }
        await exited;
    }
}

async function main() {
    const config = loadServerConfig();
    const output = [];
    const definitions = [
        { name: 'update', argument: '-update', port: config.updateServerPort },
        { name: 'login', argument: '-login', port: config.loginServerPort },
        { name: 'game', argument: '-game', port: config.port },
    ];
    const children = definitions.map(definition => ({
        ...definition,
        child: startServer(definition.name, definition.argument, output),
    }));

    try {
        const deadline = Date.now() + STARTUP_TIMEOUT_MS;
        await Promise.race([
            Promise.all(definitions.map(({ name, port }) => waitForPort(name, port, deadline))),
            waitForUnexpectedExit(children),
        ]);

        await delay(500);
        const stopped = children.find(({ child }) => child.exitCode !== null || child.signalCode !== null);
        if (stopped) {
            throw new Error(`${stopped.name} server stopped immediately after opening its port.`);
        }

        console.log(
            `Server smoke test passed: update ${config.updateServerPort}, login ${config.loginServerPort}, game ${config.port}.`,
        );
    } catch (error) {
        console.error(output.join(''));
        throw error;
    } finally {
        await stopServers(children);
    }
}

main().catch(error => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
