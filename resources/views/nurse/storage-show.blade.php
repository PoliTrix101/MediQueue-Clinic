@extends('layouts.app')

@section('title', $item->title)
@section('subtitle', $item->other_names ? 'Also called ' . $item->other_names : \App\Models\StorageItem::TYPES[$item->type])

@section('content')
<x-back :href="route('nurse.storage')">Back to storage</x-back>

@if($item->expiry_status === 'expired')
    <div class="alert alert-bad" role="alert"><x-icon name="alert" /> This item expired on {{ $item->expires_on->format('F j, Y') }}. Do not give it to patients. After you throw it away, choose Correct and set the count to 0.</div>
@endif

<div class="split">
    <div class="stack">
    <section class="card">
        <div class="card-head">
            <h2>{{ $item->type === 'medicine' ? 'Medicine information' : 'Information' }}</h2>
            <a href="{{ route('nurse.storage.edit', $item) }}" class="btn btn-secondary btn-sm">Edit</a>
        </div>
        <dl class="card-body details details-list">
            <x-detail label="Used for" :value="$item->used_for" />
            @if($item->type === 'medicine')
                <x-detail label="How to take" :value="$item->how_to_take" />
                <x-detail label="Warnings" :value="$item->warnings" />
                <x-detail label="Possible side effects" :value="$item->side_effects" />
            @endif
            <x-detail label="Notes" :value="$item->notes" />
        </dl>
    </section>
    @if($given->isNotEmpty())
        <section class="card">
            <div class="card-head"><h2>Last given in visits</h2></div>
            <ul class="list">
                @foreach($given as $one)
                    <li>
                        <div><a href="{{ route('nurse.clinic.records.show', $one->clinic_record_id) }}">{{ $one->record->student?->name ?? 'Unknown student' }}</a><br><span class="small muted">{{ $one->record->visit_date->format('F j, Y') }}</span></div>
                        <strong class="num">{{ $one->amount }}</strong>
                    </li>
                @endforeach
            </ul>
        </section>
    @endif
    </div>

    <div class="stack">
        <section class="card">
            <div class="card-head">
                <h2>{{ $item->amount }}</h2>
                <x-stock-status :value="$item->stock_status" />
            </div>
            <form method="POST" action="{{ route('nurse.storage.stock', $item) }}" class="card-body">
                @csrf
                <fieldset class="field">
                    <legend>Update stock</legend>
                    <div class="choices">
                        @foreach(['take' => ['Take out', 'Used outside a visit'], 'add' => ['Add', 'New stock'], 'set' => ['Correct', 'Set exact count']] as $value => [$label, $note])
                            <label @class(['choice', 'span-all' => $loop->last])><input type="radio" name="change" value="{{ $value }}" @checked(old('change', $item->expiry_status === 'expired' ? 'set' : ($item->quantity ? 'take' : 'add')) === $value) @disabled($value === 'take' && $item->expiry_status === 'expired')> <strong>{{ $label }}</strong><small>{{ $note }}</small></label>
                        @endforeach
                    </div>
                </fieldset>
                @if(in_array($item->type, \App\Models\StorageItem::GIVEN_TYPES, true))
                    <p class="hint">What you choose in the notes of a visit is taken out by itself. Do not take it out here again.</p>
                @endif
                <div class="form-gap"><x-input name="amount" :label="'Number of ' . $item->unit" type="number" min="0" max="1000000" inputmode="numeric" autocomplete="off" required /></div>
                <fieldset class="form-gap" id="stockExpiry">
                    <x-input name="expires_on" label="Expiry date" type="date" :value="$item->expires_on?->format('Y-m-d')" hint="New stock with a different date is saved as a separate batch." />
                </fieldset>
                <div class="form-actions"><button type="submit" class="btn btn-primary btn-block">Update stock</button></div>
            </form>
        </section>

        <section class="card">
            <div class="card-head">
                <h2>Storage details</h2>
                <a href="{{ route('nurse.storage.edit', $item) }}" class="btn btn-secondary btn-sm" aria-label="Edit storage details">Edit</a>
            </div>
            <dl class="card-body details details-list">
                <x-detail label="Type" :value="\App\Models\StorageItem::TYPES[$item->type]" />
                @if($item->type === 'medicine')
                    <x-detail label="Strength" :value="$item->strength_label" />
                @endif
                <x-detail label="Form" :value="$item->form" />
                <x-detail label="Location" :value="$item->location" />
                <div>
                    <dt>Expiry date</dt>
                    <dd>{{ $item->expires_on?->format('F j, Y') ?? '—' }} @if($item->expiry_status)<x-stock-status :value="$item->expiry_status" />@endif</dd>
                </div>
                <x-detail label="Low stock warning" :value="'At ' . number_format($item->low_stock_at) . ' or fewer'" />
                <x-detail label="Last updated" :value="$item->updated_at?->format('F j, Y g:i A')" />
            </dl>
        </section>

        <form method="POST" action="{{ route('nurse.storage.destroy', $item) }}"
            data-confirm="Remove {{ $item->title }}?"
            data-confirm-text="The item and its information will be deleted. This cannot be undone."
            data-confirm-button="Remove item">
            @csrf
            @method('DELETE')
            <button type="submit" class="btn btn-danger btn-block">Remove from storage</button>
        </form>
    </div>
</div>
@endsection

@push('scripts')
<script>
    /* The expiry date can change with new or recounted stock, not when taking some out */
    (() => {
        const expiry = document.getElementById('stockExpiry');
        const update = () => {
            expiry.hidden = expiry.disabled = document.querySelector('[name="change"]:checked')?.value === 'take';
        };
        document.querySelectorAll('[name="change"]').forEach((choice) => choice.addEventListener('change', update));
        update();
    })();
</script>
@endpush
