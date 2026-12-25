{{-- Used to add a new item and to edit one. --}}
@extends('layouts.app')

@php($back = $item->exists ? route('nurse.storage.show', $item) : route('nurse.storage'))

@section('title', $item->exists ? 'Edit ' . $item->title : 'Add Item')
@section('subtitle', $item->exists ? 'Change the details of this item' : 'Add a medicine, supply or equipment to storage')

@section('content')
<x-back :href="$back">{{ $item->exists ? 'Back to item' : 'Back to storage' }}</x-back>

<form method="POST" action="{{ $item->exists ? route('nurse.storage.update', $item) : route('nurse.storage.store') }}" class="stack">
    @csrf
    @if($item->exists) @method('PUT') @endif

    <section class="card">
        <div class="card-head"><h2>Item details</h2></div>
        <div class="card-body form-grid">
            <fieldset class="field span-all">
                <legend>Type</legend>
                <div class="choices">
                    @foreach(['medicine' => 'Pills, syrup, cream', 'supply' => 'Bandages, gloves, alcohol', 'equipment' => 'Thermometer, BP monitor'] as $value => $note)
                        <label class="choice"><input type="radio" name="type" value="{{ $value }}" @checked(old('type', $item->type) === $value) required> <strong>{{ \App\Models\StorageItem::TYPES[$value] }}</strong><small>{{ $note }}</small></label>
                    @endforeach
                </div>
                @error('type')<p class="field-error">{{ $message }}</p>@enderror
            </fieldset>

            <x-input name="name" label="Name" :value="$item->name" maxlength="150" placeholder="e.g. Paracetamol" autocomplete="off" required />
            <x-input name="other_names" label="Brand or other names" :value="$item->other_names" maxlength="255" placeholder="e.g. Biogesic" autocomplete="off" />

            @unless($item->exists)
                <x-input name="quantity" label="Quantity" type="number" min="0" max="1000000" inputmode="numeric" autocomplete="off" required />
            @endunless
            <div class="field">
                <label for="unit">Counted in <span class="required" aria-hidden="true">*</span></label>
                <select id="unit" name="unit" class="input" required>
                    @foreach(\App\Models\StorageItem::UNITS as $unit)
                        <option value="{{ $unit }}" @selected(old('unit', $item->unit) === $unit)>{{ ucfirst($unit) }}</option>
                    @endforeach
                </select>
                @error('unit')<p class="field-error">{{ $message }}</p>@enderror
            </div>
            <x-input name="low_stock_at" label="Low stock warning" type="number" :value="$item->low_stock_at" min="0" max="1000000" hint="Marks the item as low at this number or fewer." inputmode="numeric" autocomplete="off" required />
            <x-input name="expires_on" label="Expiry date" type="date" :value="$item->expires_on?->format('Y-m-d')" hint="Add stock with a different date as a separate batch, from Update stock." />
            <x-input name="location" label="Location" :value="$item->location" maxlength="150" placeholder="e.g. Cabinet A, shelf 2" autocomplete="off" />
        </div>
    </section>

    <section class="card">
        <div class="card-head"><h2>Information</h2></div>
        <div class="card-body">
            <div class="form-grid">
                <x-textarea name="used_for" label="Used for" :value="$item->used_for" placeholder="e.g. Fever, headache" />
                <x-textarea name="notes" label="Notes" :value="$item->notes" placeholder="Anything other nurses should know" />
            </div>
            <fieldset class="form-grid form-gap" id="medicineFields">
                <legend class="sr-only">Medicine information</legend>
                <x-input name="strength" label="Strength" :value="$item->strength" maxlength="100" placeholder="e.g. 500 mg" autocomplete="off" />
                <x-textarea name="how_to_take" label="How to take" :value="$item->how_to_take" placeholder="Dose, how often and the daily limit" class="span-all" />
                <x-textarea name="warnings" label="Warnings" :value="$item->warnings" placeholder="Who should not take it" />
                <x-textarea name="side_effects" label="Possible side effects" :value="$item->side_effects" />
            </fieldset>
            <div class="form-actions">
                <a href="{{ $back }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary">{{ $item->exists ? 'Save changes' : 'Add item' }}</button>
            </div>
        </div>
    </section>
</form>
@endsection

@push('scripts')
<script>
    /* Dose, side effects and warnings are only for medicines */
    (() => {
        const fields = document.getElementById('medicineFields');
        const types = document.querySelectorAll('[name="type"]');
        const update = () => {
            const isMedicine = document.querySelector('[name="type"]:checked')?.value === 'medicine';
            fields.hidden = fields.disabled = !isMedicine;
        };
        types.forEach((type) => type.addEventListener('change', update));
        update();
    })();
</script>
@endpush
