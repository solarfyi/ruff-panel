import Avatar from '@/components/Avatar';
import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { LogoutIcon, ServerIcon, ShieldCheckIcon, UserIcon, ColorSwatchIcon } from '@heroicons/react/outline';
import { useStoreState } from 'easy-peasy';
import SearchContainer from '@/components/dashboard/search/SearchContainer';
import http from '@/api/http';
import SpinnerOverlay from '@/components/elements/SpinnerOverlay';
import Brand from '@/components/Brand';

export default function NavigationBar({ children }: { children: React.ReactNode }) {
    const { username, uuid, rootAdmin } = useStoreState((state) => state.user.data!);
    const { pathname } = useLocation();
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const appearance = pathname === '/account/appearance';
    const account = pathname.startsWith('/account');

    const onTriggerLogout = () => {
        setIsLoggingOut(true);
        http.post('/auth/logout').finally(() => window.location.assign('/'));
    };

    return (
        <div className='ruff-shell'>
            <a className='ruff-skip-link' href='#client-main'>
                Skip to content
            </a>
            <aside className='ruff-sidebar'>
                <Link to='/' className='ruff-sidebar-brand'>
                    <Brand />
                </Link>
                <nav aria-label='Main'>
                    <NavLink to='/' isActive={() => !account}>
                        <ServerIcon /> Servers
                    </NavLink>
                    <NavLink to='/account' isActive={() => account && !appearance}>
                        <UserIcon /> Account
                    </NavLink>
                    {rootAdmin && (
                        <>
                            <NavLink to='/account/appearance' exact>
                                <ColorSwatchIcon /> Appearance
                            </NavLink>
                            <a href='/admin'>
                                <ShieldCheckIcon /> Admin
                            </a>
                        </>
                    )}
                </nav>
            </aside>
            <div className='ruff-shell-content'>
                <header className='ruff-topbar'>
                    <SpinnerOverlay visible={isLoggingOut} />
                    <div className='ruff-topbar-inner'>
                        <Link to='/' className='ruff-topbar-brand'>
                            <Brand />
                        </Link>
                        <SearchContainer />
                        <div className='ruff-actions'>
                            <Link
                                to='/account'
                                title={username}
                                className='ruff-profile'
                                aria-label={`Account for ${username}`}
                            >
                                <Avatar name={uuid} size={32} />
                                <strong>{username}</strong>
                            </Link>
                            <button aria-label='Sign out' title='Sign out' onClick={onTriggerLogout}>
                                <LogoutIcon />
                            </button>
                        </div>
                    </div>
                </header>
                <main id='client-main' tabIndex={-1}>
                    {children}
                </main>
            </div>
        </div>
    );
}
