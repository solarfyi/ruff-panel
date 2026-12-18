<?php

namespace Pterodactyl\Services\Helpers;

use Pterodactyl\Contracts\Repository\SettingsRepositoryInterface;

class ClientTheme
{
    private const KEY = 'ruff:client_theme';

    public const DEFAULTS = [
        'brand' => '',
        'showLogo' => true,
        'image' => 'summit',
        'accent' => '#8bd1ff',
        'background' => '#11151c',
        'surface' => '#1a202b',
        'corners' => 'soft',
        'density' => 'comfortable',
    ];

    public function __construct(private SettingsRepositoryInterface $settings)
    {
    }

    public function get(): array
    {
        $stored = json_decode($this->settings->get(self::KEY, '') ?? '', true);

        return is_array($stored) ? array_replace(self::DEFAULTS, array_intersect_key($stored, self::DEFAULTS)) : self::DEFAULTS;
    }

    public function save(array $theme): array
    {
        $theme = array_replace(self::DEFAULTS, array_intersect_key($theme, self::DEFAULTS));
        $this->settings->set(self::KEY, json_encode($theme, JSON_THROW_ON_ERROR));

        return $theme;
    }

    public static function luminance(string $hex): float
    {
        $channels = array_map(fn (string $hex) => hexdec($hex) / 255, str_split(substr($hex, 1), 2));
        $linear = array_map(fn (float $value) => $value <= 0.04045 ? $value / 12.92 : (($value + 0.055) / 1.055) ** 2.4, $channels);

        return 0.2126 * $linear[0] + 0.7152 * $linear[1] + 0.0722 * $linear[2];
    }
}
