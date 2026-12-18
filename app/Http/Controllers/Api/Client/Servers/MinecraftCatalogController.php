<?php

namespace Pterodactyl\Http\Controllers\Api\Client\Servers;

use GuzzleHttp\Psr7\Utils;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;
use Pterodactyl\Exceptions\Http\Connection\DaemonConnectionException;
use Pterodactyl\Facades\Activity;
use Pterodactyl\Http\Controllers\Api\Client\ClientApiController;
use Pterodactyl\Models\Permission;
use Pterodactyl\Models\Server;
use Pterodactyl\Repositories\Wings\DaemonFileRepository;
use Pterodactyl\Services\Servers\BukkitCatalog;
use Pterodactyl\Services\Servers\MinecraftRuntime;

class MinecraftCatalogController extends ClientApiController
{
    private const API = 'https://api.modrinth.com/v2';
    private const AGENT = 'solarfyi/ruff-panel (https://github.com/solarfyi/ruff-panel)';
    private const MAX_BYTES = 48 * 1024 * 1024;
    private const LOADERS = [
        'plugins' => ['paper', 'spigot', 'purpur', 'bukkit', 'folia', 'velocity', 'bungeecord', 'waterfall'],
        'mods' => ['fabric', 'forge', 'neoforge', 'quilt'],
    ];

    private function filters(Request $request, Server $server): array
    {
        abort_unless($request->user()->can(Permission::ACTION_FILE_READ, $server), 403);
        $data = $request->validate([
            'source' => ['sometimes', Rule::in(['modrinth', 'bukkit'])],
            'kind' => ['required', Rule::in(array_keys(self::LOADERS))],
            'loader' => ['required', 'string', 'max:20'],
            'gameVersion' => ['required', 'regex:/^1\.[0-9]{1,3}(?:\.[0-9]{1,3})?$/D'],
        ]);
        abort_unless(in_array($data['loader'], self::LOADERS[$data['kind']], true), 422, 'Choose a compatible loader.');
        abort_unless(MinecraftRuntime::capabilities($server->egg)[$data['kind']] ?? false, 422, 'This server does not support that add-on type.');

        $data['source'] ??= 'modrinth';
        abort_if($data['source'] === 'bukkit' && ($data['kind'] !== 'plugins' || $data['loader'] !== 'bukkit'),
            422, 'BukkitDev is available for Bukkit plugins.');

        return $data;
    }

    private function modrinth(string $path, array $query = []): array
    {
        try {
            $response = Http::acceptJson()->withUserAgent(self::AGENT)->connectTimeout(4)
                ->timeout(12)->withoutRedirecting()->get(self::API . $path, $query);
        } catch (\Illuminate\Http\Client\ConnectionException) {
            abort(502, 'Modrinth could not be reached.');
        }
        abort_unless($response->ok() && is_array($response->json()), 502, 'Modrinth could not return these results.');

        return $response->json();
    }

    public function search(Request $request, Server $server, BukkitCatalog $bukkit): array
    {
        $filter = $this->filters($request, $server);
        $query = $request->validate(['query' => 'nullable|string|max:80']);
        if ($filter['source'] === 'bukkit') {
            return ['projects' => $bukkit->search($query['query'] ?? '', $filter['gameVersion'])];
        }
        $data = $this->modrinth('/search', [
            'query' => $query['query'] ?? '',
            'facets' => json_encode([
                ['project_type:mod', 'project_type:plugin'],
                ['categories:' . $filter['loader']],
                ['versions:' . $filter['gameVersion']],
                ['server_side:required', 'server_side:optional'],
            ], JSON_THROW_ON_ERROR),
            'limit' => 16,
        ]);

        return ['projects' => array_map(fn (array $hit) => [
            'id' => $hit['project_id'] ?? '',
            'title' => $hit['title'] ?? '',
            'author' => $hit['author'] ?? '',
            'description' => $hit['description'] ?? '',
        ], $data['hits'] ?? [])];
    }

    public function versions(Request $request, Server $server, string $project, BukkitCatalog $bukkit): array
    {
        $filter = $this->filters($request, $server);
        $this->validateIdentifier($filter['source'], $project);
        if ($filter['source'] === 'bukkit') {
            return ['versions' => $bukkit->versions($project, $filter['gameVersion'])];
        }
        $data = $this->modrinth("/project/{$project}/version", [
            'loaders' => json_encode([$filter['loader']]),
            'game_versions' => json_encode([$filter['gameVersion']]),
        ]);

        return ['versions' => array_map(fn (array $version) => [
            'id' => $version['id'],
            'name' => $version['name'],
            'number' => $version['version_number'],
            'channel' => $version['version_type'],
            'dependencies' => count(array_filter($version['dependencies'] ?? [], fn ($item) => ($item['dependency_type'] ?? '') === 'required')),
        ], array_slice(array_filter($data, fn (array $version) => isset($version['id'], $version['name'], $version['version_number'], $version['version_type'])), 0, 25))];
    }

    public function install(Request $request, Server $server, string $project, string $version, DaemonFileRepository $repository, BukkitCatalog $bukkit): array
    {
        abort_unless($request->user()->can(Permission::ACTION_FILE_CREATE, $server), 403);
        $filter = $this->filters($request, $server);
        $this->validateIdentifier($filter['source'], $project);
        $this->validateIdentifier($filter['source'], $version);
        $download = $filter['source'] === 'bukkit' ? $bukkit->download($project, $version, $filter['gameVersion'])
            : $this->modrinthDownload($project, $version, $filter);
        $name = $download['name'];
        $size = $download['size'];
        abort_unless(preg_match('/^[A-Za-z0-9][A-Za-z0-9_.+ -]{0,180}\.jar$/iD', $name)
            && $size > 0 && $size <= self::MAX_BYTES, 422, 'This release has no supported JAR download under 48 MiB.');

        $directory = '/' . $filter['kind'];
        $lock = Cache::lock('minecraft-install:' . $server->id . ':' . $directory, 90);
        abort_unless($lock->get(), 409, 'An add-on install is already in progress.');
        try {
            $files = $repository->setServer($server);
            $missingDirectory = false;
            try {
                $entries = $files->getDirectory($directory);
            } catch (DaemonConnectionException $error) {
                if ($error->getStatusCode() !== 404) {
                    throw $error;
                }
                $missingDirectory = true;
                $entries = [];
            }
            foreach ($entries as $entry) {
                abort_if(in_array(strtolower($entry['name'] ?? ''), [strtolower($name), strtolower($name) . '.disabled'], true), 409, 'A JAR with this filename already exists.');
            }
            $stream = $this->verifiedDownload($download['url'], $download['hash'], $size, $filter['source'] === 'bukkit' ? 'sha1' : 'sha512');
            try {
                if ($missingDirectory) {
                    $files->createDirectory($filter['kind'], '/');
                }
                $files->putContent($directory . '/' . $name, $stream);
            } finally {
                $stream->close();
            }
        } finally {
            $lock->release();
        }
        Activity::event('server:file.write')->property('file', $directory . '/' . $name)->log();

        return ['name' => $name];
    }

    private function validateIdentifier(string $source, string $value): void
    {
        abort_unless(preg_match($source === 'bukkit' ? '/^[0-9]{1,12}$/D' : '/^[A-Za-z0-9]{8}$/D', $value), 404);
    }

    private function modrinthDownload(string $project, string $version, array $filter): array
    {
        $release = $this->modrinth("/version/{$version}");
        abort_unless(($release['project_id'] ?? null) === $project
            && in_array($filter['loader'], $release['loaders'] ?? [], true)
            && in_array($filter['gameVersion'], $release['game_versions'] ?? [], true), 422, 'That release does not match the selected loader and Minecraft version.');

        $file = collect($release['files'] ?? [])->first(fn ($item) => ($item['primary'] ?? false) && str_ends_with(strtolower($item['filename'] ?? ''), '.jar'));
        $file ??= collect($release['files'] ?? [])->first(fn ($item) => str_ends_with(strtolower($item['filename'] ?? ''), '.jar'));
        $name = $file['filename'] ?? '';
        $url = $file['url'] ?? '';
        $hash = $file['hashes']['sha512'] ?? '';
        $size = (int) ($file['size'] ?? 0);
        abort_unless(preg_match('~^https://cdn\.modrinth\.com/data/' . $project . '/versions/' . $version . '/[^/?#]+$~D', $url)
            && preg_match('/^[a-f0-9]{128}$/D', $hash),
            422, 'This release has no supported Modrinth download.');

        return compact('name', 'url', 'hash', 'size');
    }

    private function verifiedDownload(string $url, string $hash, int $size, string $algorithm): \Psr\Http\Message\StreamInterface
    {
        $file = Utils::streamFor(fopen('php://temp/maxmemory:1048576', 'w+b'));
        try {
            $response = Http::withUserAgent(self::AGENT)->connectTimeout(4)->timeout(30)->withoutRedirecting()
                ->withOptions(['stream' => true, 'read_timeout' => 5])->get($url);
            abort_unless($response->ok(), 502, 'The provider could not deliver the JAR.');
            $input = $response->toPsrResponse()->getBody();
            try {
                $checksum = hash_init($algorithm);
                $deadline = microtime(true) + 35;
                while (!$input->eof()) {
                    abort_if(microtime(true) > $deadline, 502, 'The JAR download timed out.');
                    $chunk = $input->read(65536);
                    abort_if($file->tell() + strlen($chunk) > $size, 502, 'The JAR exceeded its published size.');
                    hash_update($checksum, $chunk);
                    abort_unless($file->write($chunk) === strlen($chunk), 502, 'Could not stage the JAR.');
                }
                abort_unless($file->tell() === $size && hash_equals($hash, hash_final($checksum)), 502, 'The JAR did not match its published checksum.');
            } finally {
                $input->close();
            }
            $file->rewind();

            return $file;
        } catch (\Throwable $error) {
            $file->close();
            throw $error;
        }
    }
}
