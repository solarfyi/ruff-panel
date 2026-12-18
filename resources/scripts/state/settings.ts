import { action, Action } from 'easy-peasy';
import { ClientTheme } from '@/theme/clientTheme';

export interface SiteSettings {
    name: string;
    locale: string;
    clientTheme?: ClientTheme;
    recaptcha: {
        enabled: boolean;
        siteKey: string;
    };
}

export interface SettingsStore {
    data?: SiteSettings;
    setSettings: Action<SettingsStore, SiteSettings>;
    setClientTheme: Action<SettingsStore, ClientTheme>;
}

const settings: SettingsStore = {
    data: undefined,
    setClientTheme: action((state, theme) => {
        if (state.data) state.data.clientTheme = theme;
    }),

    setSettings: action((state, payload) => {
        state.data = payload;
    }),
};

export default settings;
