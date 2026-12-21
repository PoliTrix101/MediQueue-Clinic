<?php

namespace App\Http\Controllers;

use App\Models\StorageItem;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Medicines, supplies and equipment of the clinic.
 */
class NurseStorageController extends Controller
{
    // Filter value (also the name of a StorageItem scope) => label
    private const STATUSES = [
        'low' => 'Low or out of stock',
        'out' => 'Out of stock',
        'expiring' => 'Expiring soon',
        'expired' => 'Expired',
    ];

    private const MAX_QUANTITY = 1000000;

    public function index(Request $request)
    {
        $search = trim((string) $request->query('search'));
        $type = $request->query('type');
        $status = $request->query('status');

        $items = StorageItem::query()
            ->when($search !== '', fn ($query) => $query->whereAny(
                ['name', 'other_names', 'used_for', 'location'],
                'like',
                "%{$search}%"
            ))
            ->when(array_key_exists((string) $type, StorageItem::TYPES), fn ($query) => $query->where('type', $type))
            ->when(array_key_exists((string) $status, self::STATUSES), fn ($query) => $query->$status())
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(15)
            ->withQueryString();

        return view('nurse.storage', [
            'items' => $items,
            'search' => $search,
            'type' => $type,
            'status' => $status,
            'statuses' => self::STATUSES,
            'total' => StorageItem::count(),
            'low' => StorageItem::low()->count(),
            'expiring' => StorageItem::expiring()->count(),
            'expired' => StorageItem::expired()->count(),
        ]);
    }

    public function create()
    {
        return view('nurse.storage-form', ['item' => new StorageItem(['type' => 'medicine', 'low_stock_at' => 10])]);
    }

    public function store(Request $request)
    {
        $item = StorageItem::create($this->validated($request, [
            'quantity' => ['required', 'integer', 'min:0', 'max:' . self::MAX_QUANTITY],
        ]));

        return redirect()->route('nurse.storage.show', $item)->with('success', "{$item->title} was added to storage.");
    }

    public function show(StorageItem $item)
    {
        return view('nurse.storage-show', compact('item'));
    }

    public function edit(StorageItem $item)
    {
        return view('nurse.storage-form', compact('item'));
    }

    // The quantity is only changed in updateStock, so an old edit page cannot undo a newer count.
    public function update(Request $request, StorageItem $item)
    {
        $item->update($this->validated($request));

        return redirect()->route('nurse.storage.show', $item)->with('success', 'Changes saved.');
    }

    public function updateStock(Request $request, StorageItem $item)
    {
        $validated = $request->validate([
            'change' => ['required', Rule::in(['take', 'add', 'set'])],
            'amount' => ['required', 'integer', $request->input('change') === 'set' ? 'min:0' : 'min:1', 'max:' . self::MAX_QUANTITY],
            'expires_on' => ['nullable', 'date_format:Y-m-d'],
        ], [], ['expires_on' => 'expiry date']);
        $amount = (int) $validated['amount'];

        // Taking stock out never changes the expiry date.
        $expiry = $validated['change'] !== 'take' && $request->has('expires_on') ? ['expires_on' => $validated['expires_on']] : [];

        // One query that also checks the limit, so two nurses at once cannot go below zero.
        $query = StorageItem::whereKey($item->id);
        $changed = match ($validated['change']) {
            'take' => $query->where('quantity', '>=', $amount)->decrement('quantity', $amount),
            'add' => $query->where('quantity', '<=', self::MAX_QUANTITY - $amount)->increment('quantity', $amount, $expiry),
            'set' => $query->update(['quantity' => $amount] + $expiry),
        };

        $item->refresh();

        // MySQL reports no change when the count was already right.
        if (! $changed && $validated['change'] !== 'set') {
            return back()->withInput()->withErrors([
                'amount' => $validated['change'] === 'take' ? "There are only {$item->amount} left." : 'That is more than the storage can hold.',
            ]);
        }

        return redirect()->route('nurse.storage.show', $item)->with('success', "Stock updated. {$item->title}: {$item->amount} left.");
    }

    public function destroy(StorageItem $item)
    {
        $item->delete();

        return redirect()->route('nurse.storage')->with('success', "{$item->title} was removed from storage.");
    }

    private function validated(Request $request, array $extra = []): array
    {
        $data = $request->validate($extra + [
            'type' => ['required', Rule::in(array_keys(StorageItem::TYPES))],
            'name' => ['required', 'string', 'max:150'],
            'other_names' => ['nullable', 'string', 'max:255'],
            'unit' => ['required', Rule::in(StorageItem::UNITS)],
            'low_stock_at' => ['required', 'integer', 'min:0', 'max:' . self::MAX_QUANTITY],
            'expires_on' => ['nullable', 'date_format:Y-m-d'],
            'location' => ['nullable', 'string', 'max:150'],
            'used_for' => ['nullable', 'string', 'max:2000'],
            'strength' => ['nullable', 'string', 'max:100'],
            'how_to_take' => ['nullable', 'string', 'max:2000'],
            'side_effects' => ['nullable', 'string', 'max:2000'],
            'warnings' => ['nullable', 'string', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ], [], [
            'low_stock_at' => 'low stock warning',
            'expires_on' => 'expiry date',
        ]);

        if ($data['type'] !== 'medicine') {
            $data = array_merge($data, array_fill_keys(StorageItem::MEDICINE_FIELDS, null));
        }

        return $data;
    }
}
