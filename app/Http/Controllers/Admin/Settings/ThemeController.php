<?php

namespace Pterodactyl\Http\Controllers\Admin\Settings;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Pterodactyl\Http\Controllers\Controller;
use Pterodactyl\Services\Helpers\ClientTheme;

class ThemeController extends Controller
{
    public function update(Request $request, ClientTheme $theme): JsonResponse
    {
        $validated = $request->validate([
            'brand' => ['present', 'nullable', 'string', 'max:40', 'not_regex:/[\p{Cc}]/u'],
            'showLogo' => ['required', 'boolean'],
            'image' => ['required', 'in:summit,fjord,grove,ember,dusk,glacier,dune,none'],
            'accent' => ['bail', 'required', 'string', 'regex:/^#[0-9a-f]{6}$/iD', $this->readableColor(true)],
            'background' => ['bail', 'required', 'string', 'regex:/^#[0-9a-f]{6}$/iD', $this->readableColor(false)],
            'surface' => ['bail', 'required', 'string', 'regex:/^#[0-9a-f]{6}$/iD', $this->readableColor(false)],
            'corners' => ['required', 'in:square,soft,round'],
            'density' => ['required', 'in:comfortable,compact'],
        ]);
        $validated['brand'] ??= '';

        return response()->json($theme->save($validated));
    }

    private function readableColor(bool $accent): Closure
    {
        return function (string $attribute, string $value, Closure $fail) use ($accent): void {
            $luminance = ClientTheme::luminance($value);
            if ($accent && $luminance < 0.34) {
                $fail('Choose a lighter accent so buttons and links stay readable.');
            } elseif (!$accent && $luminance > 0.055) {
                $fail("Choose a darker {$attribute} so text stays readable.");
            }
        };
    }
}
