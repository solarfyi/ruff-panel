import React, { useEffect, useState } from 'react';
import { KeyIcon, TrashIcon } from '@heroicons/react/outline';
import CreateApiKeyForm from '@/components/dashboard/forms/CreateApiKeyForm';
import getApiKeys, { ApiKey } from '@/api/account/getApiKeys';
import deleteApiKey from '@/api/account/deleteApiKey';
import { format } from 'date-fns';
import { Dialog } from '@/components/elements/dialog';
import { useFlashKey } from '@/plugins/useFlash';
import { httpErrorToHuman } from '@/api/http';
import CredentialLayout from '@/components/dashboard/CredentialLayout';

export default () => {
    const [deleteIdentifier, setDeleteIdentifier] = useState('');
    const [keys, setKeys] = useState<ApiKey[]>();
    const [failed, setFailed] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const { clearAndAddHttpError } = useFlashKey('account');

    useEffect(() => {
        let cancelled = false;
        clearAndAddHttpError();
        getApiKeys()
            .then((data) => {
                if (!cancelled) setKeys(data);
            })
            .catch((error) => {
                if (!cancelled) {
                    setFailed(true);
                    clearAndAddHttpError(httpErrorToHuman(error));
                }
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const remove = async () => {
        setDeleting(true);
        clearAndAddHttpError();
        try {
            await deleteApiKey(deleteIdentifier);
            setKeys((previous) => previous?.filter((key) => key.identifier !== deleteIdentifier));
        } catch (error) {
            clearAndAddHttpError(httpErrorToHuman(error));
        } finally {
            setDeleting(false);
            setDeleteIdentifier('');
        }
    };

    return (
        <CredentialLayout
            title='API credentials'
            description='Create keys for scripts and integrations that use your account.'
            listTitle='Active API keys'
            empty='No API keys yet'
            emptyHelp='Create a key to allow an integration to access the client API.'
            formTitle='Create API key'
            loading={!keys && !failed}
            failure={failed}
            form={<CreateApiKeyForm onKeyCreated={(key) => setKeys((current) => [...(current || []), key])} />}
        >
            {keys?.length
                ? keys.map((key) => (
                      <li className='ruff-credential-row' key={key.identifier}>
                          <KeyIcon />
                          <div className='ruff-credential-info'>
                              <strong>{key.description}</strong>
                              <code>{key.identifier}</code>
                              <small>
                                  Last used {key.lastUsedAt ? format(key.lastUsedAt, 'MMM d, yyyy HH:mm') : 'never'}
                              </small>
                          </div>
                          <button
                              className='ruff-credential-delete'
                              disabled={deleting}
                              aria-label={`Revoke ${key.description}`}
                              onClick={() => setDeleteIdentifier(key.identifier)}
                          >
                              <TrashIcon />
                          </button>
                          {deleteIdentifier === key.identifier && (
                              <Dialog.Confirm
                                  open
                                  title='Revoke API key'
                                  confirm='Revoke key'
                                  onClose={() => setDeleteIdentifier('')}
                                  onConfirmed={remove}
                              >
                                  Requests using this key will lose access immediately.
                              </Dialog.Confirm>
                          )}
                      </li>
                  ))
                : null}
        </CredentialLayout>
    );
};
