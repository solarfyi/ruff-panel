<?php

namespace Pterodactyl\Services\Servers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

class BukkitCatalog
{
    private const API = 'https://api.curseforge.com/v1';
    private const MINECRAFT = 432;
    private const BUKKIT_PLUGINS = 5;

    public function search(string $query, string $gameVersion): array
    {
        $items = $this->request('/mods/search', [
            'gameId' => self::MINECRAFT,
            'classId' => self::BUKKIT_PLUGINS,
            'searchFilter' => $query,
            'gameVersion' => $gameVersion,
            'pageSize' => 16,
        ]);

        return array_map(fn (array $project) => [
            'id' => (string) $project['id'],
            'slug' => preg_match('/^[a-z0-9-]+$/D', $project['slug'] ?? '') ? $project['slug'] : null,
            'title' => $project['name'],
            'author' => $project['authors'][0]['name'] ?? '',
            'description' => $project['summary'] ?? '',
        ], array_values(array_filter($items, $this->isPlugin(...))));
    }

    public function versions(string $project, string $gameVersion): array
    {
        $this->project($project);
        $files = $this->request("/mods/{$project}/files", ['gameVersion' => $gameVersion, 'pageSize' => 25]);

        return array_map(fn (array $file) => [
            'id' => (string) $file['id'],
            'name' => $file['displayName'] ?? $file['fileName'],
            'number' => $file['displayName'] ?? $file['fileName'],
            'channel' => [1 => 'release', 2 => 'beta', 3 => 'alpha'][$file['releaseType'] ?? 0] ?? 'other',
            'dependencies' => count(array_filter($file['dependencies'] ?? [], fn (array $item) => ($item['relationType'] ?? 0) === 3)),
        ], array_values(array_filter($files, fn (array $file) => $this->isAvailable($file, $project, $gameVersion))));
    }

    public function download(string $project, string $version, string $gameVersion): array
    {
        $this->project($project);
        $item = $this->request("/mods/{$project}/files/{$version}");
        abort_unless((string) ($item['id'] ?? '') === $version && $this->isAvailable($item, $project, $gameVersion),
            422, 'This BukkitDev file is unavailable or does not match the selected Minecraft version.');

        $rawUrl = $item['downloadUrl'];
        $parts = parse_url($rawUrl);
        abort_unless(is_array($parts) && ($parts['scheme'] ?? '') === 'https'
            && in_array($parts['host'] ?? '', ['edge.forgecdn.net', 'mediafilez.forgecdn.net'], true)
            && !array_intersect_key($parts, array_flip(['user', 'pass', 'port', 'fragment', 'query']))
            && preg_match('~^/files/(\d{1,9})/(\d{1,3})/[^/?#]+$~D', $parts['path'] ?? '', $match)
            && (int) $match[1] * 1000 + (int) $match[2] === (int) $version, 422, 'Unsupported BukkitDev download URL.');

        return [
            'name' => $item['fileName'],
            'url' => 'https://mediafilez.forgecdn.net' . $parts['path'],
            'hash' => $this->checksum($item),
            'size' => (int) ($item['fileLength'] ?? 0),
        ];
    }

    private function project(string $id): void
    {
        $project = $this->request("/mods/{$id}");
        abort_unless($this->isPlugin($project) && (string) ($project['id'] ?? '') === $id && ($project['allowModDistribution'] ?? true),
            422, 'This project is unavailable for direct BukkitDev installation.');
    }

    private function isPlugin(array $project): bool
    {
        return ($project['gameId'] ?? null) === self::MINECRAFT && ($project['classId'] ?? null) === self::BUKKIT_PLUGINS;
    }

    private function isAvailable(array $file, string $project, string $gameVersion): bool
    {
        return (string) ($file['modId'] ?? '') === $project
            && isset($file['id'], $file['fileName'])
            && ($file['isAvailable'] ?? true)
            && str_ends_with(strtolower($file['fileName']), '.jar')
            && is_string($file['downloadUrl'] ?? null) && $file['downloadUrl'] !== ''
            && in_array($gameVersion, $file['gameVersions'] ?? [], true)
            && preg_match('/^[a-f0-9]{40}$/iD', $this->checksum($file)) === 1;
    }

    private function checksum(array $file): string
    {
        foreach ($file['hashes'] ?? [] as $hash) {
            if (($hash['algo'] ?? null) === 1) {
                return strtolower($hash['value'] ?? '');
            }
        }

        return '';
    }

    private function request(string $path, array $query = []): array
    {
        $key = config('ruff.curseforge_api_key');
        abort_unless(is_string($key) && trim($key) !== '', 503, 'A panel administrator needs to configure RUFF_CURSEFORGE_API_KEY for BukkitDev.');
        try {
            $response = Http::acceptJson()->withHeaders(['x-api-key' => $key])->connectTimeout(4)
                ->timeout(12)->withoutRedirecting()->get(self::API . $path, $query);
        } catch (ConnectionException) {
            abort(502, 'BukkitDev could not be reached.');
        }
        $data = $response->json('data');
        abort_unless($response->ok() && is_array($data), 502, 'BukkitDev could not return these results. Check the API key and try again.');

        return $data;
    }
}
