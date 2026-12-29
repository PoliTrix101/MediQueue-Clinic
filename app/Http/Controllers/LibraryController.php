<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\SendsGameScripts;
use App\Models\LibraryMedicine;
use App\Models\LibraryMiss;
use App\Models\LibraryScore;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Educational Horror Mode: the library of the old hospital. Every book in it is a medicine, and a ghost asks about them.
 * The rules of the game are in resources/js/library/quiz.js.
 */
class LibraryController extends Controller
{
    use SendsGameScripts;

    // The same numbers as RULES in quiz.js: 100 points for an answer, up to 50 more for a fast one, and three lives.
    private const POINTS = 100;

    private const BONUS = 50;

    private const LIVES = 3;

    /** Guests go to the maze first, because its page has the login. */
    public function show(Request $request)
    {
        if (! $request->user()) {
            return redirect()->route('maze');
        }

        return response()->view('library', ['user' => $request->user()])->header('Cache-Control', 'no-store, private');
    }

    /** The library stands in the house of the maze, so it needs those scripts too. */
    public function game(Request $request): JsonResponse
    {
        return $this->scripts($request, 'maze', 'library');
    }

    /** Asked before every run, so a change by the admin is there in the next one. */
    public function medicines(Request $request): JsonResponse
    {
        return response()->json([
            'medicines' => LibraryMedicine::orderBy('id')->get(['id', 'name', 'drug_class', 'definition', 'common_use']),
            'record' => $this->record($request->user()),
        ])->header('Cache-Control', 'no-store, private');
    }

    /** A run is over: keeps the best score, and which medicines the player got wrong. */
    public function finish(Request $request): JsonResponse
    {
        $run = $request->validate([
            'won' => ['required', 'boolean'],
            'books' => ['required', 'integer', 'min:0', 'max:10'],
            'correct' => ['required', 'integer', 'min:0', 'max:1000'],
            'score' => ['required', 'integer', 'min:' . self::POINTS * $request->integer('correct'), 'max:' . (self::POINTS + self::BONUS) * $request->integer('correct')],
            'missed' => ['present', 'array', 'max:' . self::LIVES], // one for every life that was lost
            'missed.*' => ['integer'],
        ]);
        $user = $request->user();

        $best = DB::transaction(function () use ($run, $user) {
            LibraryScore::firstOrCreate(['user_id' => $user->id]);
            $score = LibraryScore::where('user_id', $user->id)->lockForUpdate()->first(); // two tabs at once wait for each other
            $best = $run['score'] > $score->best_score;
            $score->update([
                'best_score' => max($score->best_score, $run['score']),
                'best_books' => max($score->best_books, $run['books']),
                'runs' => $score->runs + 1,
                'wins' => $score->wins + ($run['won'] ? 1 : 0),
            ]);

            // The same one can be missed twice. And the admin may have deleted one during the run.
            foreach (array_count_values(array_map('intval', $run['missed'])) as $id => $times) {
                if (LibraryMedicine::whereKey($id)->exists()) {
                    LibraryMiss::firstOrCreate(['user_id' => $user->id, 'library_medicine_id' => $id])->increment('times', $times);
                }
            }

            return $best;
        });

        return response()->json($this->record($user) + ['new_best' => $best]);
    }

    /** What the player sees in the menu and at the end: the best score, and what to study. */
    private function record(User $user): array
    {
        return [
            'best' => (int) LibraryScore::where('user_id', $user->id)->value('best_score'),
            'missed' => LibraryMiss::with('medicine:id,name')->where('user_id', $user->id)
                ->orderByDesc('times')->orderByDesc('updated_at')->limit(3)->get()
                ->map(fn (LibraryMiss $miss) => ['name' => $miss->medicine->name, 'times' => $miss->times]),
        ];
    }
}
