{{-- One $day off in the list on My Schedule. --}}
<li>
    <div><strong>{{ $day->name }}</strong><br><span class="muted small">{{ $day->dates() }}</span></div>
    <form method="POST" action="{{ route('nurse.days-off.destroy', $day) }}" data-confirm="Remove {{ $day->name }}?" data-confirm-text="Students can then book on {{ $day->first_date->eq($day->last_date) ? 'this day' : 'these days' }} if a nurse is in." data-confirm-button="Remove day off">
        @csrf
        @method('DELETE')
        <button type="submit" class="btn btn-secondary btn-sm" aria-label="Remove {{ $day->name }}">Remove</button>
    </form>
</li>
