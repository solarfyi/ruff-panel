import React, { useEffect, useRef, useState } from 'react';
import { ServerContext } from '@/state/server';
import useSWR from 'swr';
import { usePermissions } from '@/plugins/usePermissions';
import http, { httpErrorToHuman } from '@/api/http';
import getFileContents from '@/api/server/files/getFileContents';
import useWebsocketEvent from '@/plugins/useWebsocketEvent';
import { SocketEvent } from '@/components/server/events';
import { Dialog } from '@/components/elements/dialog';
import { Button } from '@/components/elements/button';

const rules = [
    { label: 'Operator', file: '/ops.json', on: 'op', off: 'deop' },
    { label: 'Whitelisted', file: '/whitelist.json', on: 'whitelist add', off: 'whitelist remove' },
    { label: 'Banned', file: '/banned-players.json', on: 'ban', off: 'pardon' },
] as const;
const permissionNode = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,126}(?:\.\*)?$/;
const worldName = /^[a-zA-Z0-9_.:-]{1,80}$/;
type Rule = typeof rules[number];

async function readFlag(uuid: string, file: string, username: string): Promise<boolean | null> {
    try {
        const entries: unknown = JSON.parse(await getFileContents(uuid, file));
        if (!Array.isArray(entries)) return null;
        return entries.some(
            (entry) => typeof entry?.name === 'string' && entry.name.toLowerCase() === username.toLowerCase()
        );
    } catch {
        return null;
    }
}

export default function PlayerDetails({
    name,
    canRun,
    listed,
    onClose,
    onPlayerChange,
}: {
    name: string;
    canRun: boolean;
    listed: boolean;
    onClose: () => void;
    onPlayerChange: () => void;
}) {
    const uuid = ServerContext.useStoreState((state) => state.server.data!.uuid);
    const [canRead] = usePermissions('file.read-content');
    const { data: flags, revalidate } = useSWR(canRead ? [uuid, 'minecraft-player-flags', name] : null, () =>
        Promise.all(rules.map(({ file }) => readFlag(uuid, file, name)))
    );
    const [pending, setPending] = useState<{ label: string; command: string }>();
    const [working, setWorking] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [coords, setCoords] = useState<number[]>();
    const [reading, setReading] = useState(false);
    const [node, setNode] = useState('');
    const [world, setWorld] = useState('');
    const scoped = world.trim();
    const validScope = !scoped || worldName.test(scoped);
    const [permissionLog, setPermissionLog] = useState<string[]>([]);
    const queryTimeout = useRef<ReturnType<typeof setTimeout>>();
    const permissionUntil = useRef(0);

    useEffect(() => () => clearTimeout(queryTimeout.current), []);
    useWebsocketEvent(SocketEvent.CONSOLE_OUTPUT, (line) => {
        // eslint-disable-next-line no-control-regex -- Console output can include ANSI formatting.
        const clean = line.replace(/\u001b\[[0-9;]*m/g, '').trim();
        if (queryTimeout.current) {
            const prefix = `${name} has the following entity data: [`;
            const data = clean.replace(/^(?:\[[^\]\r\n]+\]\s*:?\s*)*/, '');
            if (data.startsWith(prefix) && data.endsWith(']')) {
                const values = data
                    .slice(prefix.length, -1)
                    .split(',')
                    .map((value) => Number(value.trim().replace(/[dDfF]$/, '')));
                if (values.length === 3 && values.every(Number.isFinite)) {
                    clearTimeout(queryTimeout.current);
                    queryTimeout.current = undefined;
                    setCoords(values);
                    setReading(false);
                }
            }
        }
        if (Date.now() < permissionUntil.current && /\[(?:LP|LuckPerms)\]/i.test(clean)) {
            setPermissionLog((lines) => [...lines.slice(-9), clean.slice(0, 500)]);
        }
    });

    const command = async (value: string) => {
        if (!canRun || !/^[a-zA-Z0-9_]{1,16}$/.test(name))
            throw new Error('Connect to Minecraft before sending commands.');
        await http.post(`/api/client/servers/${uuid}/command`, { command: value });
    };

    const execute = async (value: string, then?: () => void) => {
        if (!canRun || working) return;
        setPending(undefined);
        setError('');
        setNotice('');
        setWorking(true);
        try {
            await command(value);
            setNotice('Command sent. Check the console for confirmation.');
            then?.();
        } catch (error) {
            setError(httpErrorToHuman(error));
        } finally {
            setWorking(false);
        }
    };

    const stage = (rule: Rule, enable: boolean) =>
        setPending({
            label: enable ? `Enable ${rule.label.toLowerCase()}` : `Remove ${rule.label.toLowerCase()}`,
            command: `${enable ? rule.on : rule.off} ${name}`,
        });

    const locate = async () => {
        setError('');
        setCoords(undefined);
        setReading(true);
        queryTimeout.current = setTimeout(() => {
            queryTimeout.current = undefined;
            setReading(false);
            setError('Minecraft did not return this player’s coordinates. Check that they are still online.');
        }, 7000);
        try {
            await command(`minecraft:data get entity ${name} Pos`);
        } catch (error) {
            clearTimeout(queryTimeout.current);
            queryTimeout.current = undefined;
            setReading(false);
            setError(httpErrorToHuman(error));
        }
    };

    const luckPerms = (action: 'info' | 'check' | 'allow' | 'deny' | 'unset') => {
        const key = node.trim();
        if (action !== 'info' && (!permissionNode.test(key) || !validScope)) return;
        const permissionCommand =
            action === 'info'
                ? 'info'
                : action === 'check'
                ? `check ${key}`
                : action === 'unset'
                ? `unset ${key}`
                : `set ${key} ${action === 'allow' ? 'true' : 'false'}`;
        const scope = action !== 'info' && scoped ? ` world=${scoped}` : '';
        const value = `lp user ${name} permission ${permissionCommand}${scope}`;
        setPermissionLog([]);
        if (action === 'info' || action === 'check') {
            permissionUntil.current = Date.now() + 7000;
            execute(value);
        } else {
            setPending({
                label: `${action === 'allow' ? 'Grant' : action === 'deny' ? 'Deny' : 'Unset'} ${key}`,
                command: value,
            });
        }
    };

    return (
        <Dialog open title={name} description={listed ? 'Online player' : 'Manage by username'} onClose={onClose}>
            <div className='ruff-editor-settings ruff-player-details'>
                <section>
                    <h3>Access</h3>
                    {rules.map((rule, index) => {
                        const value = flags?.[index];
                        return (
                            <div key={rule.file} className='ruff-player-flag'>
                                <div>
                                    <strong>{rule.label}</strong>
                                    <small>
                                        {typeof value !== 'boolean'
                                            ? 'State unavailable'
                                            : value
                                            ? 'Enabled'
                                            : 'Disabled'}
                                    </small>
                                </div>
                                <div className='ruff-manager-actions'>
                                    {typeof value !== 'boolean' ? (
                                        <>
                                            <Button.Text
                                                size={Button.Sizes.Small}
                                                disabled={!canRun || working}
                                                onClick={() => stage(rule, true)}
                                            >
                                                Enable
                                            </Button.Text>
                                            <Button.Text
                                                size={Button.Sizes.Small}
                                                disabled={!canRun || working}
                                                onClick={() => stage(rule, false)}
                                            >
                                                Remove
                                            </Button.Text>
                                        </>
                                    ) : (
                                        <button
                                            type='button'
                                            className='ruff-player-switch'
                                            role='switch'
                                            aria-label={rule.label}
                                            aria-checked={value}
                                            disabled={!canRun || working}
                                            onClick={() => stage(rule, !value)}
                                        >
                                            <span />
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                    <div className='ruff-manager-actions mt-2'>
                        {canRead && (
                            <Button.Text size={Button.Sizes.Small} disabled={working} onClick={() => revalidate()}>
                                Refresh access
                            </Button.Text>
                        )}
                        <Button.Danger
                            size={Button.Sizes.Small}
                            disabled={!listed || !canRun || working}
                            onClick={() => setPending({ label: 'Kick player', command: `kick ${name}` })}
                        >
                            Kick
                        </Button.Danger>
                    </div>
                </section>
                <section>
                    <h3>Coordinates</h3>
                    {coords && (
                        <dl className='ruff-coordinate-grid'>
                            {['X', 'Y', 'Z'].map((axis, index) => (
                                <div key={axis}>
                                    <dt>{axis}</dt>
                                    <dd>{coords[index].toFixed(2)}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                    <Button.Text disabled={!listed || !canRun || reading} onClick={locate}>
                        {reading ? 'Reading coordinates…' : 'Read coordinates'}
                    </Button.Text>
                </section>
                <section>
                    <h3>LuckPerms permissions</h3>
                    <p>Requires LuckPerms on this server. Leave the world blank to apply a node globally.</p>
                    <label className='ruff-editor-label'>
                        Permission node
                        <input
                            value={node}
                            onChange={(event) => setNode(event.target.value)}
                            maxLength={128}
                            placeholder='essentials.home'
                        />
                    </label>
                    <label className='ruff-editor-label'>
                        World context (optional)
                        <input
                            value={world}
                            onChange={(event) => setWorld(event.target.value)}
                            maxLength={80}
                            aria-invalid={!validScope}
                            placeholder='world_nether'
                        />
                    </label>
                    <div className='ruff-manager-actions'>
                        <Button.Text
                            size={Button.Sizes.Small}
                            disabled={!canRun || working}
                            onClick={() => luckPerms('info')}
                        >
                            List nodes
                        </Button.Text>
                        {(['check', 'allow', 'deny', 'unset'] as const).map((action) => (
                            <Button.Text
                                key={action}
                                size={Button.Sizes.Small}
                                disabled={!canRun || working || !validScope || !permissionNode.test(node.trim())}
                                onClick={() => luckPerms(action)}
                            >
                                {action[0].toUpperCase() + action.slice(1)}
                            </Button.Text>
                        ))}
                    </div>
                    {!!permissionLog.length && (
                        <pre className='ruff-permission-output' aria-label='LuckPerms console response'>
                            {permissionLog.join('\n')}
                        </pre>
                    )}
                </section>
                {pending && (
                    <div className='ruff-player-confirm' role='group' aria-label='Confirm player action'>
                        <p>
                            Apply “{pending.label}” to {name}?
                        </p>
                        <div className='ruff-manager-actions'>
                            <Button
                                disabled={!canRun || working}
                                onClick={() =>
                                    execute(pending.command, () => {
                                        revalidate();
                                        onPlayerChange();
                                    })
                                }
                            >
                                Confirm
                            </Button>
                            <Button.Text onClick={() => setPending(undefined)}>Cancel</Button.Text>
                        </div>
                    </div>
                )}
                {notice && (
                    <p role='status' className='ruff-editor-notice'>
                        {notice}
                    </p>
                )}
                {error && (
                    <p role='alert' className='ruff-editor-error'>
                        {error}
                    </p>
                )}
            </div>
        </Dialog>
    );
}
