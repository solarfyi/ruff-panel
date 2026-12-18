import PageContentBlock, { PageContentBlockProps } from '@/components/elements/PageContentBlock';
import React from 'react';
import classNames from 'classnames';
import { ServerContext } from '@/state/server';

interface Props extends PageContentBlockProps {
    title: string;
    hideHeading?: boolean;
}

const ServerContentBlock: React.FC<Props> = ({ title, hideHeading, children, className, ...props }) => {
    const name = ServerContext.useStoreState((state) => state.server.data!.name);

    return (
        <PageContentBlock title={`${name} | ${title}`} className={classNames('ruff-workspace', className)} {...props}>
            {!hideHeading && (
                <header className='ruff-section-heading'>
                    <p>{name}</p>
                    <h1 className='ruff-page-title'>{title}</h1>
                </header>
            )}
            {children}
        </PageContentBlock>
    );
};

export default ServerContentBlock;
