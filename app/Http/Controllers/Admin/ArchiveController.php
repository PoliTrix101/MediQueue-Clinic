<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AccountArchive;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Accounts of people who left LLCC. Nothing of them is deleted, and they can be restored.
 */
class ArchiveController extends Controller
{
    private const TABS = ['now' => 'In the archive', 'restored' => 'Restored', 'all' => 'All history'];

    public function index(Request $request)
    {
        $request->validate(['search' => 'nullable|string|max:100', 'show' => 'nullable|string']);

        $search = $request->query('search');
        $tab = array_key_exists($request->query('show'), self::TABS) ? $request->query('show') : 'now';
        $found = fn (string $tab) => AccountArchive::query()
            ->when($search, fn ($query) => $query->whereHas('user', fn ($user) => $user->search($search)))
            ->when($tab === 'now', fn ($query) => $query->whereNull('restored_at'))
            ->when($tab === 'restored', fn ($query) => $query->whereNotNull('restored_at'));

        return view('admin.archive', [
            'entries' => $found($tab)
                ->with(['user.student', 'archivedBy', 'restoredBy'])
                ->latest($tab === 'restored' ? 'restored_at' : 'archived_at')
                ->latest('id')
                ->paginate(15)
                ->withQueryString(),
            'tab' => $tab,
            'tabs' => self::TABS,
            'counts' => array_map(fn (string $tab) => $found($tab)->count(), array_combine(array_keys(self::TABS), array_keys(self::TABS))),
        ]);
    }

    public function store(Request $request, User $user)
    {
        // Somebody must always be able to open the admin pages.
        abort_if($user->role === 'admin', 404);

        $validated = $request->validate([
            'reason' => ['required', Rule::in(AccountArchive::reasonsFor($user))],
            'note' => ['nullable', 'required_if:reason,' . AccountArchive::OTHER, 'string', 'max:255'],
        ], [
            'reason.*' => 'Choose why you archive this account.',
            'note.required_if' => 'Write the reason in the note, because you chose “' . AccountArchive::OTHER . '”.',
        ]);

        return back()->with(...$user->archive($request->user(), $validated['reason'], $validated['note'] ?? null)
            ? ['success', "The account of {$user->name} is now in the archive."]
            : ['error', "The account of {$user->name} was already in the archive."]);
    }

    public function destroy(Request $request, User $user)
    {
        return back()->with(...$user->restoreAccount($request->user())
            ? ['success', "The account of {$user->name} was restored. They can log in again."]
            : ['error', "The account of {$user->name} is not in the archive."]);
    }
}
