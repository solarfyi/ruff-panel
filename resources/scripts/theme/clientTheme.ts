import { CSSProperties } from 'react';

export const themeImages = ['summit', 'fjord', 'grove', 'ember', 'dusk', 'glacier', 'dune', 'none'] as const;

export interface ClientTheme {
    showLogo: boolean;
    image: typeof themeImages[number];
    brand: string;
    accent: string;
    background: string;
    surface: string;
    corners: 'square' | 'soft' | 'round';
    density: 'comfortable' | 'compact';
}

export const defaultTheme: ClientTheme = {
    brand: '',
    showLogo: true,
    image: 'summit',
    accent: '#8bd1ff',
    background: '#11151c',
    surface: '#1a202b',
    corners: 'soft',
    density: 'comfortable',
};

export const validHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

export function luminance(hex: string): number {
    const [red, green, blue] = [1, 3, 5]
        .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
        .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
    return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

export function themeVariables(theme: ClientTheme): CSSProperties & Record<string, string> {
    return {
        '--ruff-blue': validHex(theme.accent) ? theme.accent : defaultTheme.accent,
        '--ruff-bg': validHex(theme.background) ? theme.background : defaultTheme.background,
        '--ruff-surface': validHex(theme.surface) ? theme.surface : defaultTheme.surface,
        '--ruff-radius': { square: '5px', soft: '12px', round: '20px' }[theme.corners] || '12px',
        '--ruff-spacing': theme.density === 'compact' ? '14px' : '22px',
    };
}
