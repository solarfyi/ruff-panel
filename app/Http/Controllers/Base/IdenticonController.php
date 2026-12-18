<?php

namespace Pterodactyl\Http\Controllers\Base;

use Symfony\Component\HttpFoundation\StreamedResponse;

class IdenticonController
{
    private const COLORS = [
        [121, 204, 255], [184, 152, 254], [100, 218, 179], [254, 168, 119],
        [244, 139, 184], [233, 202, 105], [119, 224, 232], [167, 224, 125],
    ];

    public function __invoke(string $seed): StreamedResponse
    {
        $hash = hash('sha256', strtolower($seed), true);

        return new StreamedResponse(function () use ($hash) {
            $image = imagecreatetruecolor(56, 56);
            $background = imagecolorallocate($image, 28, 38, 53);
            $accent = imagecolorallocate($image, ...self::COLORS[ord($hash[0]) % count(self::COLORS)]);
            imagefill($image, 0, 0, $background);

            for ($row = 0; $row < 5; ++$row) {
                for ($column = 0; $column < 5; ++$column) {
                    $index = 1 + $row * 3 + min($column, 4 - $column);
                    if ((ord($hash[$index]) & 1) === 1 || ($column === 2 && $row === 2)) {
                        $x = ($column + 1) * 8;
                        $y = ($row + 1) * 8;
                        imagefilledrectangle($image, $x, $y, $x + 7, $y + 7, $accent);
                    }
                }
            }

            imagepng($image);
        }, 200, [
            'Content-Type' => 'image/png',
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }
}
