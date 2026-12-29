<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;

trait SendsGameScripts
{
    /** All scripts of a game in one answer. One by one they would take ten times as long to get here. */
    private function scripts(Request $request, string ...$folders): JsonResponse
    {
        $files = collect($folders)
            ->flatMap(fn ($folder) => File::files(resource_path("js/{$folder}")))
            ->filter(fn ($file) => $file->getExtension() === 'js');
        $response = response()->json($files->mapWithKeys(fn ($file) => [$file->getFilenameWithoutExtension() => $file->getContents()]));
        $response->setEtag(md5($response->getContent()));
        $response->headers->set('Cache-Control', 'private, no-cache'); // the browser asks every time, but only gets it again after a change
        $response->isNotModified($request);

        return $response;
    }
}
