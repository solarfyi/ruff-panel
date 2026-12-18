import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRightIcon, DuplicateIcon, ServerIcon } from '@heroicons/react/outline';
import useSWR from 'swr';
import { Server } from '@/api/server/getServer';
import getServerResourceUsage, { ServerStats } from '@/api/server/getServerResourceUsage';
import { bytesToString, ip, mbToBytes } from '@/lib/formatters';
import CopyOnClick from '@/components/elements/CopyOnClick';
import styles from './dashboard.module.css';

const landscapes = ['fjord', 'grove', 'ember', 'dusk', 'glacier', 'dune'];
const states = {
    running: 'Online',
    offline: 'Offline',
    starting: 'Starting',
    stopping: 'Stopping',
    installing: 'Installing',
    install_failed: 'Install failed',
    reinstall_failed: 'Reinstall failed',
    restoring_backup: 'Restoring backup',
    suspended: 'Suspended',
    maintenance: 'Maintenance',
    transferring: 'Transferring',
    unknown: 'Unavailable',
    loading: 'Checking',
};

function Metric({ label, value, limit }: { label: string; value?: number; limit: number }) {
    const format = (amount: number) => (label === 'CPU' ? `${Number(amount.toFixed(1))}%` : bytesToString(amount, 1));
    const used = value === undefined ? '—' : format(value);
    const max = limit > 0 ? format(limit) : 'Unlimited';
    const high = value !== undefined && limit > 0 && value >= limit * 0.9;

    return (
        <div className={styles.metric} data-high={high} title={`${label}: ${used} / ${max}`}>
            <span>{label}</span>
            <strong>{used}</strong>
            <div className={styles.track}>
                {limit > 0 && value !== undefined && (
                    <div style={{ width: `${Math.min(100, (value / limit) * 100)}%` }} />
                )}
            </div>
            <small>{limit > 0 ? `of ${max}` : max}</small>
        </div>
    );
}

export default function ServerRow({ server }: { server: Server }) {
    const { allocations, limits, uuid } = server;
    const allocation = allocations.find((item) => item.isDefault);
    const address = allocation && `${allocation.alias || ip(allocation.ip)}:${allocation.port}`;
    const image = landscapes[parseInt(uuid.slice(0, 8), 16) % landscapes.length];
    const blocked = server.isNodeUnderMaintenance
        ? 'maintenance'
        : server.isTransferring
        ? 'transferring'
        : server.status;
    const { data, error } = useSWR<ServerStats>(
        blocked ? null : ['server-usage', uuid],
        () => getServerResourceUsage(uuid),
        { refreshInterval: 30000, errorRetryInterval: 30000 }
    );
    const stats = blocked || error || data?.isSuspended ? undefined : data;
    const state = blocked || (error || data?.isSuspended ? 'unknown' : stats?.status || 'loading');

    return (
        <article className={styles.server}>
            <div className={styles.cover} style={{ backgroundImage: `url('/landscapes/${image}.png')` }}>
                <span className={styles.status} data-state={state}>
                    {states[state]}
                </span>
            </div>
            <div className={styles.identity}>
                <Link to={`/server/${server.id}`} title={server.name}>
                    <h2>{server.name}</h2>
                    <ChevronRightIcon />
                </Link>
                {address && (
                    <CopyOnClick text={address}>
                        <button title='Copy server address' aria-label={`Copy ${address}`}>
                            <span>{address}</span>
                            <DuplicateIcon />
                        </button>
                    </CopyOnClick>
                )}
                {server.description && <p title={server.description}>{server.description}</p>}
            </div>
            <div className={styles.resources}>
                <Metric label='CPU' value={stats?.cpuUsagePercent} limit={limits.cpu} />
                <Metric label='Memory' value={stats?.memoryUsageInBytes} limit={mbToBytes(limits.memory)} />
                <Metric label='Disk' value={stats?.diskUsageInBytes} limit={mbToBytes(limits.disk)} />
            </div>
            <div className={styles.node} title={server.node}>
                <ServerIcon />
                <span>{server.node}</span>
            </div>
        </article>
    );
}
