<?php

namespace App\Http\Controllers;

use App\Models\StorageItem;
use Illuminate\Http\JsonResponse;

/**
 * The medicines for the shelves of the 3D storage room on the login page (public/js/store.js).
 *
 * Everyone can open this without logging in. So it says what each medicine is and whether the
 * clinic has it, but never how many, where they are kept, when they expire or what nurses noted.
 */
class MedicineRoomController extends Controller
{
    private const FIELDS = ['other_names', 'used_for', 'how_to_take', 'side_effects', 'warnings'];

    public function __invoke(): JsonResponse
    {
        $medicines = StorageItem::where('type', 'medicine')
            ->orderBy('name')->orderBy('strength')->orderBy('id')
            ->get()
            // Batches with different expiry dates are one medicine here.
            ->groupBy(fn (StorageItem $item) => mb_strtolower("{$item->name}|{$item->strength}|{$item->unit}"))
            ->map(fn ($batches) => [
                'name' => $batches[0]->name,
                'strength' => $batches[0]->strength_label,
                'form' => $batches[0]->form,
                'unit' => $batches[0]->unit,
                'available' => $batches->contains(fn (StorageItem $item) => $item->quantity > 0 && $item->expiry_status !== 'expired'),
            ] + array_combine(self::FIELDS, array_map(fn (string $field) => $batches->pluck($field)->first(fn ($text) => filled($text)), self::FIELDS)))
            ->values();

        return response()->json($medicines);
    }
}
