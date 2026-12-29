{{--
    Chooses medicine and supplies from storage in the visit form. Behaviour: js/mediqueue.js.
    $given is storage item id => how many. $taken is the same, for what a finished visit already took out.
    $removed is what was given but is not in the storage list any more.
--}}
@props(['items', 'given', 'taken', 'removed'])
@php($batches = $items->countBy('title'))
<fieldset class="field span-all given" data-given>
    <legend><span class="for-illness">Medication given, from storage</span><span class="for-injury">Medicine and supplies used, from storage</span></legend>
    @if($items->isEmpty())
        <p class="hint">Nothing in <a href="{{ route('nurse.storage') }}">storage</a> can be given now.</p>
    @else
        <div class="given-add">
            <select class="input" aria-label="Medicine or supply" autocomplete="off">
                <option value="">Choose from storage</option>
                @foreach($items->groupBy('type') as $type => $group)
                    <optgroup label="{{ \App\Models\StorageItem::TYPES[$type] }}">
                        @foreach($group as $item)
                            <option value="{{ $item->id }}" @disabled(isset($given[$item->id]))>{{ $item->title }} ({{ $item->amount }}{{ $batches[$item->title] > 1 && $item->expires_on ? ', expires ' . $item->expires_on->format('M Y') : '' }})</option>
                        @endforeach
                    </optgroup>
                @endforeach
            </select>
            <button type="button" class="btn btn-secondary"><x-icon name="plus" /> Add</button>
        </div>
    @endif
    <ul class="given-list">
        @foreach($items as $item)
            @php($chosen = isset($given[$item->id]))
            <li data-item="{{ $item->id }}" @unless($chosen) hidden @endunless>
                <label for="given{{ $item->id }}"><strong>{{ $item->title }}</strong> <small>{{ $item->amount }} in storage</small></label>
                <input type="number" id="given{{ $item->id }}" name="given[{{ $item->id }}]" class="input" value="{{ $given[$item->id] ?? 1 }}" min="1" max="{{ max(1, min(1000, $item->quantity + ($taken[$item->id] ?? 0))) }}" inputmode="numeric" autocomplete="off" required
                    @disabled(! $chosen) @error("given.{$item->id}") aria-invalid="true" @enderror>
                <span>{{ $item->unit }}</span>
                <button type="button" class="btn btn-secondary btn-sm" aria-label="Take {{ $item->title }} off the list">Remove</button>
                @error("given.{$item->id}")<p class="field-error">{{ $message }}</p>@enderror
            </li>
        @endforeach
        @foreach($removed as $item)
            <li><span><strong>{{ $item->name }}</strong> <small>{{ $item->amount }}, not in the storage list any more</small></span></li>
        @endforeach
    </ul>
    @if($items->isNotEmpty())
        <p class="hint">{{ $taken ? 'If you change this, the stock changes too.' : 'The stock goes down when you complete the consultation.' }}</p>
    @endif
</fieldset>
