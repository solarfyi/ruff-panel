import Avatar from '@/components/Avatar';
import React from 'react';
import { AtSymbolIcon, KeyIcon } from '@heroicons/react/outline';
import UpdatePasswordForm from '@/components/dashboard/forms/UpdatePasswordForm';
import UpdateEmailAddressForm from '@/components/dashboard/forms/UpdateEmailAddressForm';
import ConfigureTwoFactorForm from '@/components/dashboard/forms/ConfigureTwoFactorForm';
import PageContentBlock from '@/components/elements/PageContentBlock';
import FlashMessageRender from '@/components/FlashMessageRender';
import MessageBox from '@/components/MessageBox';
import { useLocation } from 'react-router-dom';
import { useStoreState } from 'easy-peasy';

export default () => {
    const { state } = useLocation<{ twoFactorRedirect?: boolean } | undefined>();
    const user = useStoreState((state) => state.user.data!);

    return (
        <PageContentBlock title='Account' className='ruff-workspace'>
            <h1 className='ruff-page-title'>Account</h1>
            {state?.twoFactorRedirect && (
                <MessageBox title='Two-step verification required' type='error'>
                    Enable two-step verification to continue.
                </MessageBox>
            )}
            <div className='ruff-account-grid'>
                <aside className='ruff-account-summary' aria-label='Account details'>
                    <div className='ruff-panel ruff-account-profile'>
                        <Avatar name={user.uuid} size={56} className='ruff-account-avatar' />
                        <h2>{user.username}</h2>
                        <p>{user.email}</p>
                        {user.rootAdmin && <span className='ruff-admin-role'>Administrator</span>}
                    </div>
                    <section className='ruff-panel ruff-account-verification'>
                        <h2>Two-step verification</h2>
                        <ConfigureTwoFactorForm />
                    </section>
                </aside>
                <div className='ruff-account-forms'>
                    <section className='ruff-panel ruff-account-form'>
                        <h2>
                            <AtSymbolIcon /> Email address
                        </h2>
                        <FlashMessageRender byKey='account:email' className='mb-4' />
                        <UpdateEmailAddressForm />
                    </section>
                    <section className='ruff-panel ruff-account-form'>
                        <h2>
                            <KeyIcon /> Password
                        </h2>
                        <FlashMessageRender byKey='account:password' className='mb-4' />
                        <UpdatePasswordForm />
                    </section>
                </div>
            </div>
        </PageContentBlock>
    );
};
