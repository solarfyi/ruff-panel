import styled from 'styled-components/macro';
import tw from 'twin.macro';

export default styled.div<{ $hoverable?: boolean }>`
    ${tw`flex rounded no-underline text-neutral-200 items-center bg-neutral-700 p-4 border border-transparent transition-colors duration-150 overflow-hidden`};

    background: var(--ruff-surface);
    border: 1px solid var(--ruff-line);
    border-radius: calc(var(--ruff-radius) / 2);
    ${(props) => props.$hoverable !== false && ' &:hover { background: var(--ruff-layer); }'};

    & .icon {
        ${tw`rounded-full w-16 flex items-center justify-center bg-neutral-500 p-3`};
    }
`;
