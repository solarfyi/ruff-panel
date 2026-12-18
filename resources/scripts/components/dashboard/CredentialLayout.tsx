import React from 'react';
import { KeyIcon } from '@heroicons/react/outline';
import PageContentBlock from '@/components/elements/PageContentBlock';
import FlashMessageRender from '@/components/FlashMessageRender';
import Spinner from '@/components/elements/Spinner';

interface Props {
    title: string;
    description: string;
    listTitle: string;
    empty: string;
    emptyHelp: string;
    formTitle: string;
    form: React.ReactNode;
    loading: boolean;
    failure?: boolean;
    children?: React.ReactNode;
}

export default function CredentialLayout({
    title,
    description,
    listTitle,
    empty,
    emptyHelp,
    formTitle,
    form,
    loading,
    failure,
    children,
}: Props) {
    return (
        <PageContentBlock title={title} className='ruff-workspace'>
            <header className='ruff-editor-heading'>
                <h1 className='ruff-page-title'>{title}</h1>
                <p>{description}</p>
            </header>
            <FlashMessageRender byKey='account' className='mb-4' />
            <div className='ruff-credential-grid'>
                <section className='ruff-panel ruff-credential-list' aria-labelledby='credential-list-title'>
                    <h2 id='credential-list-title'>{listTitle}</h2>
                    {loading ? (
                        <Spinner centered />
                    ) : failure ? (
                        <p className='ruff-credential-unavailable' role='status'>
                            Could not load credentials.
                        </p>
                    ) : children ? (
                        <ul>{children}</ul>
                    ) : (
                        <div className='ruff-credential-empty'>
                            <span>
                                <KeyIcon />
                            </span>
                            <h3>{empty}</h3>
                            <p>{emptyHelp}</p>
                        </div>
                    )}
                </section>
                <section className='ruff-panel ruff-credential-form' aria-labelledby='credential-form-title'>
                    <h2 id='credential-form-title'>{formTitle}</h2>
                    {form}
                </section>
            </div>
        </PageContentBlock>
    );
}
