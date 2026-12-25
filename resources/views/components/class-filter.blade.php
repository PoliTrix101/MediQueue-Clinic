{{-- Course and year lists that filter every page of an admin list, not only the rows on screen. --}}
@props(['action', 'filtered'])
<form method="GET" action="{{ $action }}">
    <x-class-fields />
    <button type="submit" class="btn btn-primary">Filter</button>
    @if($filtered)
        <a href="{{ $action }}" class="btn btn-secondary">Clear</a>
    @endif
</form>
