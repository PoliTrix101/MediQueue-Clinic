<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The horror game behind the front door of the school on the login page.
 * Guests only get the login. The game itself is never sent to them: its scripts are not in public/.
 */
class MazeController extends Controller
{
    private const ROLES = ['admin' => 'Administrator', 'nurse' => 'Nurse', 'staff' => 'Staff', 'user' => 'Student'];

    public function show(Request $request)
    {
        return response()->view('maze', ['user' => $request->user()])->header('Cache-Control', 'no-store, private');
    }

    /** The pop-up on the right asks this before the menu opens. The game does not start without this answer. */
    public function verify(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'verified' => true,
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => self::ROLES[$user->role] ?? 'Student',
        ])->header('Cache-Control', 'no-store, private');
    }

    /** All scripts of the game in one answer. One by one they would take ten times as long to get here. */
    public function game(Request $request): JsonResponse
    {
        $files = collect(File::files(resource_path('js/maze')))->filter(fn ($file) => $file->getExtension() === 'js');
        $response = response()->json($files->mapWithKeys(fn ($file) => [$file->getFilenameWithoutExtension() => $file->getContents()]));
        $response->setEtag(md5($response->getContent()));
        $response->headers->set('Cache-Control', 'private, no-cache'); // the browser asks every time, but only gets it again after a change
        $response->isNotModified($request);

        return $response;
    }

    /** The pictures and shapes of the house, in one file (resources/maze/README.md says where they come from). Only for accounts, like the game. */
    public function pack(Request $request): BinaryFileResponse
    {
        $response = response()->file(resource_path('maze/house.pack'), ['Content-Type' => 'application/octet-stream'])->setAutoEtag();
        $response->headers->set('Cache-Control', 'private, no-cache');
        $response->isNotModified($request);

        return $response;
    }
}
