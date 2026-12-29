<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\LibraryMedicine;
use App\Models\LibraryScore;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The medicines of Educational Horror Mode, and how the players do.
 */
class LibraryMedicineController extends Controller
{
    public function index()
    {
        return view('admin.library.index', [
            'medicines' => LibraryMedicine::withSum('misses', 'times')->orderBy('name')->paginate(15),
            'missed' => LibraryMedicine::whereHas('misses')->withSum('misses', 'times')->withCount('misses')->orderByDesc('misses_sum_times')->orderBy('name')->limit(5)->get(),
            'scores' => LibraryScore::with(['user:id,name,email', 'user.student'])->orderByDesc('best_score')->orderBy('updated_at')->limit(10)->get(),
        ]);
    }

    public function create()
    {
        return view('admin.library.form', ['medicine' => new LibraryMedicine]);
    }

    public function store(Request $request)
    {
        $medicine = LibraryMedicine::create($this->validated($request));

        return redirect()->route('admin.library.index')->with('success', "{$medicine->name} was added to the game.");
    }

    public function edit(LibraryMedicine $medicine)
    {
        return view('admin.library.form', compact('medicine'));
    }

    public function update(Request $request, LibraryMedicine $medicine)
    {
        $medicine->update($this->validated($request, $medicine));

        return redirect()->route('admin.library.index')->with('success', "{$medicine->name} was saved.");
    }

    public function destroy(LibraryMedicine $medicine)
    {
        if (LibraryMedicine::count() <= LibraryMedicine::MINIMUM) {
            return back()->with('error', 'The game needs at least ' . LibraryMedicine::MINIMUM . ' medicines, because every question has ' . LibraryMedicine::MINIMUM . ' choices. Add another one first.');
        }

        $medicine->delete();

        return redirect()->route('admin.library.index')->with('success', "{$medicine->name} was deleted from the game.");
    }

    // Two medicines with the same name or definition would make a question with two right answers.
    private function validated(Request $request, ?LibraryMedicine $medicine = null): array
    {
        $unique = fn (string $column) => Rule::unique('library_medicines', $column)->ignore($medicine);

        return $request->validate([
            'name' => ['required', 'string', 'max:80', $unique('name')],
            'drug_class' => ['required', 'string', 'max:120'],
            'definition' => ['required', 'string', 'max:120', $unique('definition')],
            'common_use' => ['required', 'string', 'max:255'],
        ], [
            'definition.unique' => 'Another medicine already has this definition. Then a question would have two right answers.',
        ]);
    }
}
