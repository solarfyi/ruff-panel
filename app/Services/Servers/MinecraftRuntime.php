<?php

namespace Pterodactyl\Services\Servers;

use Pterodactyl\Models\Egg;

class MinecraftRuntime
{
    public static function capabilities(Egg $egg): ?array
    {
        $features = $egg->inherit_features ?? [];
        $name = $egg->name;
        $hybrid = (bool) preg_match('/\b(?:mohist|arclight|magma)\b/i', $name);
        $proxy = (bool) preg_match('/\b(?:bungeecord|waterfall|velocity)\b/i', $name);
        $plugins = $hybrid || $proxy || in_array('minecraft-plugins', $features, true)
            || (bool) preg_match('/\b(?:paper(?:mc)?|purpur|spigot|craftbukkit|bukkit|folia|pufferfish)\b/i', $name);
        $mods = $hybrid || in_array('minecraft-mods', $features, true)
            || (bool) preg_match('/\b(?:neo[- ]?forge|forge|fabric|quilt|sponge(?:vanilla|forge)?)\b/i', $name);
        $players = !$proxy && (in_array('minecraft-players', $features, true) || $plugins || $mods
            || ((bool) preg_match('/\bminecraft\b/i', $name) && !(bool) preg_match('/\b(?:bedrock|pocketmine|nukkit)\b/i', $name)));

        return $plugins || $mods || $players ? compact('plugins', 'mods', 'players') : null;
    }
}
