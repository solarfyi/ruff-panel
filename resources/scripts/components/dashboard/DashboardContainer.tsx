import React, { useEffect, useState } from 'react';
import { Server } from '@/api/server/getServer';
import getServers from '@/api/getServers';
import ServerRow from '@/components/dashboard/ServerRow';
import Spinner from '@/components/elements/Spinner';
import PageContentBlock from '@/components/elements/PageContentBlock';
import useFlash from '@/plugins/useFlash';
import { useStoreState } from 'easy-peasy';
import { usePersistedState } from '@/plugins/usePersistedState';
import { PlusIcon, SearchIcon, ViewGridIcon, ViewListIcon, XIcon } from '@heroicons/react/outline';
import useSWR from 'swr';
import { PaginatedResult } from '@/api/http';
import Pagination from '@/components/elements/Pagination';
import { useLocation } from 'react-router-dom';
import styles from './dashboard.module.css';

export default () => {
    const { search } = useLocation();
    const initialParams = new URLSearchParams(search);
    const defaultPage = Number(initialParams.get('page') || '1');
    const [query, setQuery] = useState(initialParams.get('search')?.trim() || '');
    const [searchInput, setSearchInput] = useState(query);

    const [page, setPage] = useState(Number.isSafeInteger(defaultPage) && defaultPage > 0 ? defaultPage : 1);
    const { clearFlashes, clearAndAddHttpError } = useFlash();
    const uuid = useStoreState((state) => state.user.data!.uuid);
    const rootAdmin = useStoreState((state) => state.user.data!.rootAdmin);
    const [showOnlyAdmin, setShowOnlyAdmin] = usePersistedState(`${uuid}:show_all_servers`, false);

    const [list, setList] = usePersistedState(`${uuid}:list_layout`, false);
    const others = Boolean(rootAdmin && showOnlyAdmin);

    const {
        data: servers,
        error,
        revalidate,
    } = useSWR<PaginatedResult<Server>>(['/api/client/servers', others, page, query], () =>
        getServers({ page, query: query || undefined, type: others ? 'admin' : undefined })
    );

    useEffect(() => {
        if (!servers) return;
        if (servers.pagination.currentPage > 1 && !servers.items.length) {
            setPage(1);
        }
    }, [servers]);

    useEffect(() => {
        // Don't use react-router to handle changing this part of the URL, otherwise it
        // triggers a needless re-render. We just want to track this in the URL incase the
        // user refreshes the page.
        const params = new URLSearchParams();
        if (query) params.set('search', query);
        if (page > 1) params.set('page', String(page));
        const suffix = params.toString();
        window.history.replaceState(window.history.state, document.title, suffix ? `/?${suffix}` : '/');
    }, [page, query]);

    useEffect(() => {
        if (error) clearAndAddHttpError({ key: 'dashboard', error });
        if (!error) clearFlashes('dashboard');
    }, [error]);

    const applySearch = (value: string) => {
        setQuery(value.trim());
        setPage(1);
    };

    const noServers = !query && !error && servers?.pagination.total === 0;
    const canCreate = rootAdmin && servers && (!noServers || others);
    const clearSearch = () => {
        setSearchInput('');
        applySearch('');
    };

    return (
        <PageContentBlock title='Servers' showFlashKey='dashboard' className='ruff-dashboard'>
            <div className={styles.heading}>
                <h1>Servers{servers && <span>{servers.pagination.total}</span>}</h1>
                {canCreate && (
                    <a className={styles.create} href='/admin/servers/new'>
                        <PlusIcon />
                        Create server
                    </a>
                )}
            </div>
            <div className={styles.toolbar}>
                {rootAdmin && (
                    <div className={styles.scopes} role='group' aria-label='Server ownership'>
                        {['My servers', 'Other servers'].map((label, index) => (
                            <button
                                key={label}
                                aria-pressed={others === Boolean(index)}
                                onClick={() => {
                                    setShowOnlyAdmin(Boolean(index));
                                    setPage(1);
                                }}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                )}
                {!noServers && (
                    <>
                        <form
                            className={styles.search}
                            role='search'
                            onSubmit={(event) => {
                                event.preventDefault();
                                applySearch(searchInput);
                            }}
                        >
                            <button type='submit' aria-label='Search'>
                                <SearchIcon />
                            </button>
                            <input
                                type='search'
                                aria-label='Search servers'
                                placeholder='Search servers…'
                                title='Search by name, ID, or IPv4 address'
                                value={searchInput}
                                onChange={(event) => {
                                    const value = event.currentTarget.value;
                                    setSearchInput(value);
                                    if (!value) applySearch('');
                                }}
                            />
                            {(searchInput || query) && (
                                <button type='button' aria-label='Clear search' onClick={clearSearch}>
                                    <XIcon />
                                </button>
                            )}
                        </form>
                        <div className={styles.layouts} role='group' aria-label='Server layout'>
                            <button
                                title='Grid view'
                                aria-label='Grid view'
                                aria-pressed={!list}
                                onClick={() => setList(false)}
                            >
                                <ViewGridIcon />
                            </button>
                            <button
                                title='List view'
                                aria-label='List view'
                                aria-pressed={!!list}
                                onClick={() => setList(true)}
                            >
                                <ViewListIcon />
                            </button>
                        </div>
                    </>
                )}
            </div>
            {error ? (
                <button className={styles.create} onClick={() => revalidate()}>
                    Retry
                </button>
            ) : !servers ? (
                <Spinner centered size='large' />
            ) : (
                <Pagination data={servers} onPageSelect={setPage}>
                    {({ items }) =>
                        items.length ? (
                            <div className={list ? styles.list : styles.grid}>
                                {items.map((server) => (
                                    <ServerRow key={server.uuid} server={server} />
                                ))}
                            </div>
                        ) : (
                            <div className={styles.empty}>
                                <img src='/landscapes/summit.png' alt='' />
                                <div>
                                    <h2>
                                        {query ? 'No matching servers' : others ? 'No other servers' : 'No servers yet'}
                                    </h2>
                                    {query ? (
                                        <>
                                            <p>Try a different server name, ID, or IPv4 address.</p>
                                            <button className={styles.secondary} onClick={clearSearch}>
                                                Clear search
                                            </button>
                                        </>
                                    ) : others ? (
                                        <p>Servers you manage only as an administrator will appear here.</p>
                                    ) : rootAdmin ? (
                                        <>
                                            <p>
                                                To host your first game, connect a node and assign a network address.
                                                Then create a server on that node.
                                            </p>
                                            <div className={styles.links}>
                                                <a className={styles.create} href='/admin/servers/new'>
                                                    <PlusIcon />
                                                    Create server
                                                </a>
                                                <a className={styles.secondary} href='/admin/nodes'>
                                                    Manage nodes
                                                </a>
                                            </div>
                                        </>
                                    ) : (
                                        <p>
                                            Ask your administrator to assign a server to your account or invite you as a
                                            subuser.
                                        </p>
                                    )}
                                </div>
                            </div>
                        )
                    }
                </Pagination>
            )}
        </PageContentBlock>
    );
};
