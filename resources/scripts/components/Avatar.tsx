import React from 'react';
import classNames from 'classnames';

interface Props {
    name: string;
    size?: number;
    className?: string;
}

export default function Avatar({ name, size = 40, className }: Props) {
    return (
        <img
            className={classNames('ruff-avatar', className)}
            src={`/identicons/v1/${encodeURIComponent(name)}.png`}
            width={size}
            height={size}
            alt=''
        />
    );
}
