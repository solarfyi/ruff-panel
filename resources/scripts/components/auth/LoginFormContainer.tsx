import React, { forwardRef } from 'react';
import { Form } from 'formik';
import Brand from '@/components/Brand';
import FlashMessageRender from '@/components/FlashMessageRender';

type Props = React.DetailedHTMLProps<React.FormHTMLAttributes<HTMLFormElement>, HTMLFormElement> & {
    title?: string;
};

export default forwardRef<HTMLFormElement, Props>(({ title, children, ...props }, ref) => (
    <main className='ruff-auth-panel'>
        <Brand />
        <div className='ruff-auth-body'>
            {title && <h1>{title}</h1>}
            <FlashMessageRender />
            <Form {...props} ref={ref}>
                <div>{children}</div>
            </Form>
        </div>
        <footer>
            &copy; 2015 – {new Date().getFullYear()}{' '}
            <a rel='noopener noreferrer' href='https://pterodactyl.io' target='_blank'>
                Pterodactyl Software
            </a>
        </footer>
    </main>
));
