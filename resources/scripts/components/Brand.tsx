import React from 'react';
import { useStoreState } from 'easy-peasy';

export default function Brand() {
    const name = useStoreState(
        (state) => state.settings.data?.clientTheme?.brand || state.settings.data?.name || 'Ruff Panel'
    );

    const showLogo = useStoreState((state) => state.settings.data?.clientTheme?.showLogo !== false);

    return (
        <span className='ruff-brand'>
            {showLogo && <img src='/ruff.svg' alt='' />}
            <span>{name}</span>
        </span>
    );
}
