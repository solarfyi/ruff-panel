import AddonCatalog from '@/components/server/minecraft/AddonCatalog';
import React, { useRef, useState } from 'react';
import axios from 'axios';
import useSWR from 'swr';
import { Link } from 'react-router-dom';
import { ArchiveIcon, UploadIcon } from '@heroicons/react/outline';
import { ServerContext } from '@/state/server';
import ServerContentBlock from '@/components/elements/ServerContentBlock';
import { Button } from '@/components/elements/button';
import { Dialog } from '@/components/elements/dialog';
import Spinner from '@/components/elements/Spinner';
import loadDirectory, { FileObject } from '@/api/server/files/loadDirectory';
import renameFiles from '@/api/server/files/renameFiles';
import deleteFiles from '@/api/server/files/deleteFiles';
import getFileUploadUrl from '@/api/server/files/getFileUploadUrl';
import createDirectory from '@/api/server/files/createDirectory';
import { httpErrorToHuman } from '@/api/http';
import { usePermissions } from '@/plugins/usePermissions';
import { bytesToString } from '@/lib/formatters';

const jar = /\.jar(?:\.disabled)?$/i;

export default function JarManager({ kind }: { kind: 'plugins' | 'mods' }) {
    const uuid = ServerContext.useStoreState((state) => state.server.data!.uuid);
    const id = ServerContext.useStoreState((state) => state.server.data!.id);
    const [create, update, remove] = usePermissions(['file.create', 'file.update', 'file.delete']);
    const directory = '/' + kind;
    const singular = kind === 'plugins' ? 'plugin' : 'mod';
    const title = kind === 'plugins' ? 'Plugins' : 'Mods';
    const { data, error, revalidate } = useSWR([uuid, 'minecraft-addons', directory], () =>
        loadDirectory(uuid, directory)
    );
    const files = data
        ?.filter((file) => file.isFile && !file.isSymlink && jar.test(file.name))
        .sort((a, b) => a.name.localeCompare(b.name));
    const input = useRef<HTMLInputElement>(null);
    const [tab, setTab] = useState<'installed' | 'browse'>('installed');
    const [busy, setBusy] = useState(false);
    const [pending, setPending] = useState<FileObject | null>(null);
    const [failure, setFailure] = useState('');
    const [notice, setNotice] = useState('');

    const run = async (operation: () => Promise<unknown>, message: string) => {
        setBusy(true);
        setFailure('');
        setNotice('');
        try {
            await operation();
            setNotice(message);
        } catch (error) {
            setFailure(httpErrorToHuman(error));
        } finally {
            await revalidate();
            setBusy(false);
        }
    };

    const upload = (file?: File) => {
        if (!file || busy || !create) return;
        setNotice('');
        if (!/\.jar$/i.test(file.name)) {
            setFailure('Choose a .jar file.');
            return;
        }
        if (
            data?.some(
                ({ name }) =>
                    name.toLowerCase() === file.name.toLowerCase() ||
                    name.toLowerCase() === file.name.toLowerCase() + '.disabled'
            )
        ) {
            setFailure('A file with this name is already present. Rename or remove it first.');
            return;
        }
        return run(async () => {
            const url = await getFileUploadUrl(uuid);
            const body = new FormData();
            body.append('files', file);
            await axios.post(url, body, { params: { directory } });
        }, 'Upload complete. Restart the server to load the new file.');
    };

    const toggle = (file: FileObject) => {
        const disabled = /\.disabled$/i.test(file.name);
        const next = disabled ? file.name.slice(0, -'.disabled'.length) : file.name + '.disabled';
        if (data?.some(({ name }) => name === next)) {
            setNotice('');
            setFailure('A file with the destination name already exists.');
            return;
        }
        run(
            () => renameFiles(uuid, directory, [{ from: file.name, to: next }]),
            'File updated. Restart the server to apply the change.'
        );
    };

    return (
        <ServerContentBlock title={title}>
            <div className='ruff-editor-switch ruff-catalog-tabs' role='group' aria-label='Add-on views'>
                <button type='button' aria-pressed={tab === 'installed'} onClick={() => setTab('installed')}>
                    Installed
                </button>
                <button type='button' aria-pressed={tab === 'browse'} onClick={() => setTab('browse')}>
                    Browse add-ons
                </button>
            </div>
            {tab === 'browse' ? (
                <AddonCatalog kind={kind} canInstall={create} refresh={() => revalidate()} />
            ) : (
                <>
                    <div className='ruff-manager-toolbar'>
                        <p>
                            Manage .jar files in <code>{directory}</code>. Match your server version and restart after
                            changes.
                        </p>
                        <div>
                            <Link to={`/server/${id}/files#${directory}`}>Open folder</Link>
                            {create && !error && (
                                <>
                                    <input
                                        hidden
                                        ref={input}
                                        type='file'
                                        accept='.jar'
                                        aria-label={`Select ${singular} jar`}
                                        onChange={(event) => {
                                            upload(event.currentTarget.files?.[0]);
                                            event.currentTarget.value = '';
                                        }}
                                    />
                                    <Button disabled={busy || !data} onClick={() => input.current?.click()}>
                                        <UploadIcon className='w-4 mr-2' />
                                        Upload {singular}
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                    {failure && (
                        <p className='ruff-manager-error' role='alert'>
                            {failure}
                        </p>
                    )}
                    {notice && (
                        <p className='ruff-manager-notice' role='status'>
                            {notice}
                        </p>
                    )}
                    <section className='ruff-panel ruff-manager-list' aria-label={`Installed ${kind}`}>
                        <h2>
                            Installed {kind}
                            {files && <span>{files.length}</span>}
                        </h2>
                        {error ? (
                            <div className='ruff-credential-empty'>
                                <h3>Could not open {directory}</h3>
                                <p>{httpErrorToHuman(error)}</p>
                                <div className='ruff-manager-actions'>
                                    <Button.Text disabled={busy} onClick={() => revalidate()}>
                                        Retry
                                    </Button.Text>
                                    {create && (
                                        <Button
                                            disabled={busy}
                                            onClick={() =>
                                                run(() => createDirectory(uuid, '/', kind), 'Folder created.')
                                            }
                                        >
                                            Create folder
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ) : !files ? (
                            <Spinner centered />
                        ) : files.length ? (
                            <ul>
                                {files.map((file) => {
                                    const disabled = /\.disabled$/i.test(file.name);
                                    return (
                                        <li key={file.key} className='ruff-manager-row'>
                                            <ArchiveIcon />
                                            <div>
                                                <strong>{file.name.replace(/\.disabled$/i, '')}</strong>
                                                <small>
                                                    {disabled ? 'Disabled' : 'Enabled'} · {bytesToString(file.size)}
                                                </small>
                                            </div>
                                            <div className='ruff-manager-actions'>
                                                {update && (
                                                    <Button.Text
                                                        size={Button.Sizes.Small}
                                                        disabled={busy}
                                                        onClick={() => toggle(file)}
                                                    >
                                                        {disabled ? 'Enable' : 'Disable'}
                                                    </Button.Text>
                                                )}
                                                {remove && (
                                                    <Button.Danger
                                                        variant={Button.Variants.Secondary}
                                                        size={Button.Sizes.Small}
                                                        disabled={busy}
                                                        onClick={() => setPending(file)}
                                                    >
                                                        Delete
                                                    </Button.Danger>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <div className='ruff-credential-empty'>
                                <span>
                                    <ArchiveIcon />
                                </span>
                                <h3>No {kind} installed</h3>
                                <p>Upload a compatible {singular} to get started.</p>
                            </div>
                        )}
                    </section>
                    <Dialog.Confirm
                        open={!!pending}
                        title={`Delete ${singular}`}
                        confirm='Delete file'
                        onClose={() => setPending(null)}
                        onConfirmed={() => {
                            if (pending)
                                run(
                                    () => deleteFiles(uuid, directory, [pending.name]),
                                    'File deleted. Restart the server to apply the change.'
                                );
                            setPending(null);
                        }}
                    >
                        Delete {pending?.name} from {directory}?
                    </Dialog.Confirm>
                </>
            )}
        </ServerContentBlock>
    );
}
