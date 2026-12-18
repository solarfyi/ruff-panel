import styled from 'styled-components/macro';
import tw from 'twin.macro';

const SubNavigation = styled.nav`
    ${tw`w-full overflow-x-auto`};
    background: var(--ruff-bg);
    border-bottom: 1px solid var(--ruff-line);

    & > div {
        ${tw`flex items-center text-sm mx-auto`};
        max-width: 1200px;
        width: calc(100% - 32px);
        @media (min-width: 1024px) {
            width: calc(100% - 56px);
        }

        & > a,
        & > div {
            ${tw`inline-block py-3 px-3 text-neutral-300 no-underline whitespace-nowrap transition-all duration-150`};

            &:not(:first-of-type) {
                ${tw`ml-2`};
            }

            &:hover {
                ${tw`text-neutral-100`};
            }

            &:active,
            &.active {
                color: var(--ruff-blue);
                box-shadow: inset 0 -2px var(--ruff-blue);
            }
        }
    }
`;

export default SubNavigation;
