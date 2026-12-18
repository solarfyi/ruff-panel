import React, { useState } from 'react';
import { SearchIcon } from '@heroicons/react/outline';
import useSWR from 'swr';
import { ServerContext } from '@/state/server';
import http, { httpErrorToHuman } from '@/api/http';
import { Button } from '@/components/elements/button';
import Spinner from '@/components/elements/Spinner';
import { Dialog } from '@/components/elements/dialog';

const loaders = {
    plugins: ['paper', 'spigot', 'purpur', 'bukkit', 'folia', 'velocity', 'bungeecord', 'waterfall'],
    mods: ['fabric', 'forge', 'neoforge', 'quilt'],
};

type Source = 'modrinth' | 'bukkit';

interface Project {
    id: string;
    title: string;
    author: string;
    description: string;
    slug?: string;
}
interface Release {
    id: string;
    number: string;
    channel: string;
    dependencies: number;
}

export default function AddonCatalog({
    kind,
    canInstall,
    refresh,
}: {
    kind: 'plugins' | 'mods';
    canInstall: boolean;
    refresh: () => void;
}) {
    const uuid = ServerContext.useStoreState((state) => state.server.data!.uuid);
    const base = `/api/client/servers/${uuid}/minecraft/catalog`;
    const [source, setSource] = useState<Source>('modrinth');
    const [query, setQuery] = useState('');
    const [gameVersion, setGameVersion] = useState('');
    const [loader, setLoader] = useState(loaders[kind][0]);
    const [search, setSearch] = useState<{
        query: string;
        gameVersion: string;
        loader: string;
        kind: typeof kind;
        source: Source;
    }>();
    const [project, setProject] = useState<Project | null>(null);
    const [version, setVersion] = useState('');
    const [installing, setInstalling] = useState(false);
    const [feedback, setFeedback] = useState('');
    const [installError, setInstallError] = useState('');
    const validVersion = /^1\.\d{1,3}(?:\.\d{1,3})?$/.test(gameVersion.trim());

    const { data: projects, error: searchError } = useSWR(search ? [base, search] : null, () =>
        http.get<{ projects: Project[] }>(base, { params: search }).then(({ data }) => data.projects)
    );
    const { data: versions, error: versionError } = useSWR(project && search ? [base, project.id, search] : null, () =>
        http
            .get<{ versions: Release[] }>(`${base}/${project?.id}/versions`, { params: search })
            .then(({ data }) => data.versions)
    );
    const release = versions?.find((item) => item.id === version);

    const install = async () => {
        if (!canInstall || !project || !release || !search || installing) return;
        setInstalling(true);
        setInstallError('');
        try {
            const { data } = await http.post<{ name: string }>(`${base}/${project.id}/versions/${release.id}`, search, {
                timeout: 75000,
            });
            setFeedback(`${data.name} installed. Restart Minecraft to load it.`);
            setProject(null);
            refresh();
        } catch (error) {
            setInstallError(httpErrorToHuman(error));
        } finally {
            setInstalling(false);
        }
    };

    return (
        <section className='ruff-panel ruff-editor-settings ruff-catalog'>
            <h2>Search add-ons</h2>
            {kind === 'plugins' && (
                <div className='ruff-editor-switch ruff-catalog-tabs' role='group' aria-label='Plugin source'>
                    {(['modrinth', 'bukkit'] as const).map((provider) => (
                        <button
                            key={provider}
                            type='button'
                            aria-pressed={source === provider}
                            onClick={() => {
                                setSource(provider);
                                setSearch(undefined);
                                setFeedback('');
                            }}
                        >
                            {provider === 'bukkit' ? 'BukkitDev' : 'Modrinth'}
                        </button>
                    ))}
                </div>
            )}
            {source === 'bukkit' && (
                <p className='ruff-catalog-empty'>
                    BukkitDev uses the panel’s CurseForge API key. Check that the release supports your
                    Bukkit-compatible server.
                </p>
            )}
            <form
                className='ruff-catalog-filters'
                onSubmit={(event) => {
                    event.preventDefault();
                    if (validVersion) {
                        setFeedback('');
                        setSearch({
                            kind,
                            query: query.trim(),
                            gameVersion: gameVersion.trim(),
                            loader: source === 'bukkit' ? 'bukkit' : loader,
                            source,
                        });
                    }
                }}
            >
                <label className='ruff-editor-label'>
                    Search
                    <input
                        maxLength={80}
                        placeholder={`Search ${kind}`}
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                </label>
                <label className='ruff-editor-label'>
                    Minecraft version
                    <input
                        required
                        placeholder='1.21.4'
                        value={gameVersion}
                        maxLength={12}
                        onChange={(event) => setGameVersion(event.target.value)}
                    />
                </label>
                <label className='ruff-editor-label'>
                    Loader
                    <select
                        value={source === 'bukkit' ? 'bukkit' : loader}
                        disabled={source === 'bukkit'}
                        onChange={(event) => setLoader(event.target.value)}
                    >
                        {loaders[kind].map((value) => (
                            <option key={value}>{value}</option>
                        ))}
                    </select>
                </label>
                <Button disabled={!validVersion}>
                    <SearchIcon className='mr-2 w-4' />
                    Search
                </Button>
            </form>
            {feedback && (
                <p className='ruff-manager-notice' role='status'>
                    {feedback}
                </p>
            )}
            {searchError ? (
                <p className='ruff-manager-error' role='alert'>
                    {httpErrorToHuman(searchError)}
                </p>
            ) : search && !projects ? (
                <Spinner centered />
            ) : projects?.length ? (
                <ul className='ruff-catalog-results'>
                    {projects.map((item) => (
                        <li key={item.id}>
                            <div>
                                <h3>{item.title}</h3>
                                <small>{item.author}</small>
                                <p>{item.description}</p>
                            </div>
                            <Button.Text
                                onClick={() => {
                                    setProject(item);
                                    setVersion('');
                                    setInstallError('');
                                }}
                            >
                                Versions
                            </Button.Text>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className='ruff-catalog-empty'>
                    {search
                        ? 'No matching projects.'
                        : 'Enter your server’s Minecraft version and loader to find compatible releases.'}
                </p>
            )}
            <Dialog
                open={!!project}
                title={project?.title || 'Add-on release'}
                onClose={() => !installing && setProject(null)}
            >
                <div className='ruff-editor-settings'>
                    {versionError ? (
                        <p role='alert'>{httpErrorToHuman(versionError)}</p>
                    ) : !versions ? (
                        <Spinner centered />
                    ) : !versions.length ? (
                        <p>No compatible releases are available.</p>
                    ) : (
                        <label className='ruff-editor-label'>
                            Release
                            <select
                                disabled={installing}
                                value={version}
                                onChange={(event) => setVersion(event.target.value)}
                            >
                                <option value=''>Choose a release</option>
                                {versions.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.number} · {item.channel}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}
                    {release && release.dependencies > 0 && (
                        <p className='ruff-catalog-empty'>
                            Install the {release.dependencies} required dependencies separately. Check the project’s
                            release notes.
                        </p>
                    )}
                    {project && (search?.source !== 'bukkit' || !!project.slug) && (
                        <a
                            className='ruff-catalog-source'
                            href={
                                search?.source === 'bukkit'
                                    ? `https://www.curseforge.com/minecraft/bukkit-plugins/${project.slug}`
                                    : `https://modrinth.com/project/${project.id}`
                            }
                            target='_blank'
                            rel='noopener noreferrer'
                        >
                            View on {search?.source === 'bukkit' ? 'BukkitDev' : 'Modrinth'}
                        </a>
                    )}
                    {installError && (
                        <p className='ruff-manager-error' role='alert'>
                            {installError}
                        </p>
                    )}
                    {canInstall && (
                        <div className='mt-4'>
                            <Button disabled={!release || installing} onClick={install}>
                                {installing ? 'Installing…' : 'Install JAR'}
                            </Button>
                        </div>
                    )}
                </div>
            </Dialog>
        </section>
    );
}
