<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\SendsGameScripts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The horror game behind the front door of the school on the login page.
 * Guests only get the login. The game itself is never sent to them: its scripts are not in public/.
 */
class MazeController extends Controller
{
    use SendsGameScripts;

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

    public function game(Request $request): JsonResponse
    {
        return $this->scripts($request, 'maze');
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
