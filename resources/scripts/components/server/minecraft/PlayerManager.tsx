import React, { useEffect, useRef, useState } from 'react';
import { RefreshIcon, UserGroupIcon } from '@heroicons/react/outline';
import http, { httpErrorToHuman } from '@/api/http';
import { ServerContext } from '@/state/server';
import ServerContentBlock from '@/components/elements/ServerContentBlock';
import { SocketEvent } from '@/components/server/events';
import { Button } from '@/components/elements/button';
import PlayerDetails from '@/components/server/minecraft/PlayerDetails';
import useWebsocketEvent from '@/plugins/useWebsocketEvent';

const playerName = /^[A-Za-z0-9_]{1,16}$/;
type Players = { names: string[]; online: number; capacity: number };

function readPlayerList(line: string): Players | null {
    // eslint-disable-next-line no-control-regex -- Minecraft may colorize output with ANSI escapes.
    const cleaned = line.replace(/\u001b\[[0-9;]*m/g, '').trim();
    const result =
        /^(?:\[[^\]\r\n]+\]\s*:?\s*)*There are (\d+) of (?:a max(?:imum)? of )?(\d+) players online:\s*(.*)$/i.exec(
            cleaned
        );
    if (!result) return null;
    const [, online, capacity, names] = result;
    return {
        online: Number(online),
        capacity: Number(capacity),
        names: names
            .split(',')
            .map((name) => name.trim())
            .filter((name) => playerName.test(name)),
    };
}

export default function PlayerManager() {
    const uuid = ServerContext.useStoreState((state) => state.server.data!.uuid);
    const connected = ServerContext.useStoreState((state) => state.socket.connected);
    const status = ServerContext.useStoreState((state) => state.status.value);
    const online = connected && status === 'running';
    const [players, setPlayers] = useState<Players | null>(null);
    const [name, setName] = useState('');
    const [selected, setSelected] = useState<string | null>(null);
    const [reading, setReading] = useState(false);
    const [error, setError] = useState('');
    const timeout = useRef<ReturnType<typeof setTimeout>>();

    const finish = () => {
        if (timeout.current) clearTimeout(timeout.current);
        timeout.current = undefined;
        setReading(false);
    };

    useEffect(() => () => clearTimeout(timeout.current), []);
    useEffect(() => {
        if (!online) {
            finish();
            setPlayers(null);
        }
    }, [online]);

    useWebsocketEvent(SocketEvent.CONSOLE_OUTPUT, (line) => {
        if (!timeout.current) return;
        const list = readPlayerList(line);
        if (!list) return;
        finish();
        setPlayers(list);
    });

    const refresh = async () => {
        if (!online || timeout.current) return;
        setError('');
        setReading(true);
        timeout.current = setTimeout(() => {
            finish();
            setError('The server did not return a standard Minecraft player list. Check the console for its reply.');
        }, 8000);
        try {
            await http.post(`/api/client/servers/${uuid}/command`, { command: 'list' });
        } catch (error) {
            finish();
            setError(httpErrorToHuman(error));
        }
    };

    useEffect(() => {
        if (online) refresh();
    }, [online]);

    return (
        <ServerContentBlock title='Players'>
            <div className='ruff-manager-toolbar'>
                <p>Select a player to view coordinates, update access, or edit LuckPerms nodes.</p>
                <Button.Text disabled={!online || reading} onClick={refresh}>
                    <RefreshIcon className='mr-2 w-4' />
                    {reading ? 'Refreshing…' : 'Refresh players'}
                </Button.Text>
            </div>
            {error && (
                <p className='ruff-manager-error' role='alert'>
                    {error}
                </p>
            )}
            <section className='ruff-panel ruff-manager-list'>
                <h2>
                    Online players
                    {players && (
                        <span>
                            {players.online} / {players.capacity}
                        </span>
                    )}
                </h2>
                {players?.names.length ? (
                    <ul className='ruff-player-grid'>
                        {[...new Set(players.names)].map((player) => (
                            <li key={player}>
                                <button type='button' onClick={() => setSelected(player)}>
                                    <span className='ruff-player-avatar' aria-hidden='true'>
                                        {player.slice(0, 2).toUpperCase()}
                                    </span>
                                    <strong>{player}</strong>
                                    <small>Online</small>
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className='ruff-credential-empty'>
                        <span>
                            <UserGroupIcon />
                        </span>
                        <h3>
                            {online
                                ? reading
                                    ? 'Loading players…'
                                    : 'No online players listed'
                                : 'Server connection required'}
                        </h3>
                        <p>
                            {online
                                ? 'Refresh to request the player list again.'
                                : 'Start the server and wait for the console to connect.'}
                        </p>
                    </div>
                )}
            </section>
            <form
                className='ruff-panel ruff-editor-settings ruff-player-lookup'
                onSubmit={(event) => {
                    event.preventDefault();
                    if (playerName.test(name.trim())) setSelected(name.trim());
                }}
            >
                <label className='ruff-editor-label'>
                    Manage by username
                    <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        maxLength={16}
                        placeholder='Minecraft username'
                    />
                </label>
                <Button.Text disabled={!online || !playerName.test(name.trim())}>Open player</Button.Text>
            </form>
            {selected && (
                <PlayerDetails
                    key={selected}
                    name={selected}
                    canRun={online}
                    listed={!!players?.names.some((player) => player.toLowerCase() === selected.toLowerCase())}
                    onClose={() => setSelected(null)}
                    onPlayerChange={refresh}
                />
            )}
        </ServerContentBlock>
    );
}
