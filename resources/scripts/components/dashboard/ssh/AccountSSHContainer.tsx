import React, { useEffect } from 'react';
import { KeyIcon } from '@heroicons/react/outline';
import { useSSHKeys } from '@/api/account/ssh-keys';
import { useFlashKey } from '@/plugins/useFlash';
import { format } from 'date-fns';
import CreateSSHKeyForm from '@/components/dashboard/ssh/CreateSSHKeyForm';
import DeleteSSHKeyButton from '@/components/dashboard/ssh/DeleteSSHKeyButton';
import CredentialLayout from '@/components/dashboard/CredentialLayout';

export default () => {
    const { clearAndAddHttpError } = useFlashKey('account');
    const { data, error } = useSSHKeys({ revalidateOnMount: true, revalidateOnFocus: false });
    useEffect(() => {
        clearAndAddHttpError(error);
    }, [error]);

    return (
        <CredentialLayout
            title='SSH keys'
            description='Use public keys to authenticate when transferring server files over SFTP.'
            listTitle='Registered SSH keys'
            empty='No SSH keys yet'
            emptyHelp='Add your public key to connect to your servers using SFTP.'
            formTitle='Add SSH key'
            loading={!data && !error}
            failure={!!error}
            form={<CreateSSHKeyForm />}
        >
            {data?.length
                ? data.map((key) => (
                      <li className='ruff-credential-row' key={key.fingerprint}>
                          <KeyIcon />
                          <div className='ruff-credential-info'>
                              <strong>{key.name}</strong>
                              <code>SHA256:{key.fingerprint}</code>
                              <small>Added {format(key.createdAt, 'MMM d, yyyy HH:mm')}</small>
                          </div>
                          <DeleteSSHKeyButton name={key.name} fingerprint={key.fingerprint} />
                      </li>
                  ))
                : null}
        </CredentialLayout>
    );
};
