import React, { useState } from 'react';
import { SearchIcon } from '@heroicons/react/outline';
import useEventListener from '@/plugins/useEventListener';
import SearchModal from '@/components/dashboard/search/SearchModal';

export default () => {
    const [visible, setVisible] = useState(false);

    useEventListener('keydown', (e: KeyboardEvent) => {
        if (['input', 'textarea'].indexOf(((e.target as HTMLElement).tagName || 'input').toLowerCase()) < 0) {
            if (
                !visible &&
                ((e.metaKey && e.key === '/') || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k'))
            ) {
                e.preventDefault();
                setVisible(true);
            }
        }
    });

    return (
        <>
            {visible && <SearchModal appear visible={visible} onDismissed={() => setVisible(false)} />}
            <button
                type='button'
                className='ruff-topbar-search'
                aria-label='Quick search'
                title='Quick search (Ctrl or ⌘ K)'
                onClick={() => setVisible(true)}
            >
                <SearchIcon />
                <span>Search servers</span>
                <kbd aria-hidden='true'>Ctrl K</kbd>
            </button>
        </>
    );
};
