import styled from 'styled-components/macro';
import { breakpoint } from '@/theme';
import tw from 'twin.macro';

const ContentContainer = styled.div`
    max-width: 1256px;
    ${tw`mx-auto px-4`};

    ${breakpoint('lg')`
        ${tw`px-7`};
    `};
`;
ContentContainer.displayName = 'ContentContainer';

export default ContentContainer;
