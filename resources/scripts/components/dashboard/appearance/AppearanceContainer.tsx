import React, { FormEvent, useState } from 'react';
import { useStoreActions, useStoreState } from 'easy-peasy';
import { ColorSwatchIcon, DesktopComputerIcon, DeviceMobileIcon, ServerIcon, UserIcon } from '@heroicons/react/outline';
import PageContentBlock from '@/components/elements/PageContentBlock';
import { NotFound } from '@/components/elements/ScreenBlock';
import { Button } from '@/components/elements/button';
import http, { httpErrorToHuman } from '@/api/http';
import { ClientTheme, defaultTheme, luminance, themeImages, themeVariables, validHex } from '@/theme/clientTheme';

const presets = [
    { name: 'Glacier', accent: '#8bd1ff', background: '#11151c', surface: '#1a202b' },
    { name: 'Amethyst', accent: '#c4afff', background: '#15121e', surface: '#211a30' },
    { name: 'Ember', accent: '#ffc087', background: '#1b1411', surface: '#2a201c' },
];

const colorFields = [
    { key: 'accent', label: 'Accent' },
    { key: 'background', label: 'Background' },
    { key: 'surface', label: 'Panels' },
] as const;

const previews = ['Servers', 'Account', 'Sign-in'] as const;
type PreviewPage = typeof previews[number];

function ThemePreview({ theme, brand }: { theme: ClientTheme; brand: string }) {
    const [page, setPage] = useState<PreviewPage>('Servers');
    const [mobile, setMobile] = useState(false);

    return (
        <section className='ruff-panel ruff-editor-preview'>
            <div className='ruff-editor-preview-toolbar'>
                <h2>Live preview</h2>
                <div className='ruff-editor-switch' role='group' aria-label='Preview size'>
                    <button
                        type='button'
                        aria-label='Desktop preview'
                        aria-pressed={!mobile}
                        onClick={() => setMobile(false)}
                    >
                        <DesktopComputerIcon />
                    </button>
                    <button
                        type='button'
                        aria-label='Mobile preview'
                        aria-pressed={mobile}
                        onClick={() => setMobile(true)}
                    >
                        <DeviceMobileIcon />
                    </button>
                </div>
            </div>
            <div className='ruff-editor-switch ruff-preview-routes' role='group' aria-label='Preview page'>
                {previews.map((value) => (
                    <button type='button' key={value} aria-pressed={page === value} onClick={() => setPage(value)}>
                        {value}
                    </button>
                ))}
            </div>
            <div className='ruff-theme-preview' data-mobile={mobile} style={themeVariables(theme)}>
                <div className='ruff-preview-app' aria-label={`${page} theme preview`}>
                    <div className='ruff-preview-brand'>
                        {theme.showLogo && <img src='/ruff.svg' alt='' />}
                        <span>{theme.brand || brand}</span>
                    </div>
                    {page !== 'Sign-in' && (
                        <div className='ruff-preview-navigation'>
                            <span data-active={page === 'Servers'}>
                                <ServerIcon /> Servers
                            </span>
                            <span data-active={page === 'Account'}>
                                <UserIcon /> Account
                            </span>
                        </div>
                    )}
                    <div className='ruff-preview-main'>
                        {page === 'Sign-in' && theme.image !== 'none' && (
                            <img className='ruff-signin-preview-art' src={`/landscapes/${theme.image}.png`} alt='' />
                        )}
                        {page === 'Servers' ? (
                            <>
                                <h3>Servers</h3>
                                <div className='ruff-preview-card'>
                                    <div className='ruff-preview-landscape'>
                                        <img src='/landscapes/fjord.png' alt='' />
                                    </div>
                                    <div className='ruff-preview-card-content'>
                                        <span className='ruff-preview-online'>Online</span>
                                        <h4>Minecraft server</h4>
                                        <p>play.example.test:25565</p>
                                        <div className='ruff-preview-card-footer'>
                                            <span>Memory</span>
                                            <strong>1.4 / 4 GiB</strong>
                                        </div>
                                        <div className='ruff-preview-meter'>
                                            <span />
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                <h3>{page === 'Account' ? 'Account' : 'Sign in'}</h3>
                                <div className='ruff-preview-card ruff-preview-card-content'>
                                    <h4>{page === 'Account' ? 'Email address' : 'Username or email'}</h4>
                                    <div className='ruff-preview-input'>admin@example.test</div>
                                    <span className='ruff-preview-primary'>
                                        {page === 'Account' ? 'Update email' : 'Sign in'}
                                    </span>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

export default function AppearanceContainer() {
    const settings = useStoreState((state) => state.settings.data!);
    const isAdmin = useStoreState((state) => !!state.user.data?.rootAdmin);
    const setTheme = useStoreActions((actions) => actions.settings.setClientTheme);
    const saved = settings.clientTheme || defaultTheme;
    const [draft, setDraft] = useState<ClientTheme>(saved);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const dirty = Object.keys(defaultTheme).some(
        (key) => draft[key as keyof ClientTheme] !== saved[key as keyof ClientTheme]
    );
    const invalidColor = colorFields.find(
        ({ key }) =>
            !validHex(draft[key]) || (key === 'accent' ? luminance(draft[key]) < 0.34 : luminance(draft[key]) > 0.055)
    );

    if (!isAdmin) return <NotFound />;

    const change = (patch: Partial<ClientTheme>) => {
        setDraft((current) => ({ ...current, ...patch }));
        setNotice('');
        setError('');
    };

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (saving || invalidColor || !dirty) return;
        setSaving(true);
        setError('');
        try {
            const { data } = await http.patch<ClientTheme>('/admin/settings/client-theme', draft);
            setTheme(data);
            setDraft(data);
            setNotice('Theme saved for all clients.');
        } catch (error) {
            setError(httpErrorToHuman(error));
        } finally {
            setSaving(false);
        }
    };

    return (
        <PageContentBlock title='Client appearance' className='ruff-workspace'>
            <header className='ruff-editor-heading'>
                <h1 className='ruff-page-title'>Client appearance</h1>
                <p>Style the client panel and sign-in screens. Changes go live when you save.</p>
            </header>
            <div className='ruff-editor-grid'>
                <form className='ruff-panel ruff-editor-settings' onSubmit={save}>
                    <fieldset disabled={saving}>
                        <legend>
                            <ColorSwatchIcon /> Theme settings
                        </legend>
                        <label className='ruff-editor-label' htmlFor='theme-brand'>
                            Panel name
                        </label>
                        <input
                            id='theme-brand'
                            maxLength={40}
                            placeholder={settings.name}
                            value={draft.brand}
                            onChange={(event) => change({ brand: event.target.value })}
                        />
                        <label className='ruff-logo-toggle'>
                            <input
                                type='checkbox'
                                checked={draft.showLogo}
                                onChange={(event) => change({ showLogo: event.target.checked })}
                            />
                            Show panel logo
                        </label>
                        <div className='ruff-editor-group'>
                            <h3>Sign-in image</h3>
                            <div className='ruff-theme-images' role='group' aria-label='Sign-in image'>
                                {themeImages.map((image) => (
                                    <button
                                        key={image}
                                        type='button'
                                        aria-pressed={draft.image === image}
                                        onClick={() => change({ image })}
                                    >
                                        {image !== 'none' && <img src={`/landscapes/${image}.png`} alt='' />}
                                        <span>{image === 'none' ? 'No image' : image}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className='ruff-editor-group'>
                            <h3>Palettes</h3>
                            <div className='ruff-presets'>
                                {presets.map(({ name, accent, background, surface }) => (
                                    <button
                                        key={name}
                                        type='button'
                                        onClick={() => change({ accent, background, surface })}
                                        aria-pressed={
                                            draft.accent === accent &&
                                            draft.background === background &&
                                            draft.surface === surface
                                        }
                                    >
                                        <span className='ruff-preset-colors' aria-hidden='true'>
                                            <i style={{ background }} />
                                            <i style={{ background: surface }} />
                                            <i style={{ background: accent }} />
                                        </span>
                                        {name}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className='ruff-editor-group'>
                            <h3>Custom colors</h3>
                            <div className='ruff-color-fields'>
                                {colorFields.map(({ key, label }) => (
                                    <div key={key} className='ruff-color-field'>
                                        <label className='ruff-editor-label' htmlFor={`theme-${key}`}>
                                            {label}
                                        </label>
                                        <div>
                                            <input
                                                type='color'
                                                aria-label={`Pick ${label.toLowerCase()} color`}
                                                value={validHex(draft[key]) ? draft[key] : defaultTheme[key]}
                                                onChange={(event) => change({ [key]: event.target.value })}
                                            />
                                            <input
                                                id={`theme-${key}`}
                                                spellCheck={false}
                                                maxLength={7}
                                                value={draft[key]}
                                                aria-invalid={invalidColor?.key === key}
                                                onChange={(event) => change({ [key]: event.target.value })}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {invalidColor && (
                                <p className='ruff-editor-error' role='status'>
                                    {validHex(draft[invalidColor.key])
                                        ? `Choose a ${
                                              invalidColor.key === 'accent' ? 'lighter' : 'darker'
                                          } ${invalidColor.label.toLowerCase()} for readable text.`
                                        : `Enter a six-digit hex color for ${invalidColor.label.toLowerCase()}.`}
                                </p>
                            )}
                        </div>
                        <div className='ruff-editor-options'>
                            <label className='ruff-editor-label'>
                                Corners
                                <select
                                    value={draft.corners}
                                    onChange={(event) =>
                                        change({ corners: event.target.value as ClientTheme['corners'] })
                                    }
                                >
                                    <option value='square'>Subtle</option>
                                    <option value='soft'>Soft</option>
                                    <option value='round'>Rounded</option>
                                </select>
                            </label>
                            <label className='ruff-editor-label'>
                                Spacing
                                <select
                                    value={draft.density}
                                    onChange={(event) =>
                                        change({ density: event.target.value as ClientTheme['density'] })
                                    }
                                >
                                    <option value='comfortable'>Comfortable</option>
                                    <option value='compact'>Compact</option>
                                </select>
                            </label>
                        </div>
                        <div className='ruff-editor-save'>
                            <Button disabled={!dirty || !!invalidColor || saving}>
                                {saving ? 'Saving…' : 'Save theme'}
                            </Button>
                            {dirty && (
                                <button type='button' onClick={() => change(saved)}>
                                    Discard changes
                                </button>
                            )}
                            <button type='button' onClick={() => change(defaultTheme)}>
                                Restore defaults
                            </button>
                        </div>
                    </fieldset>
                    {notice && (
                        <p role='status' className='ruff-editor-notice'>
                            {notice}
                        </p>
                    )}
                    {error && (
                        <p role='alert' className='ruff-editor-error'>
                            {error}
                        </p>
                    )}
                </form>
                <ThemePreview theme={draft} brand={settings.name} />
            </div>
        </PageContentBlock>
    );
}
