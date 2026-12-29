{{-- Under a search: some people it fits are in the archive, and not in this list. --}}
@props(['count', 'search'])
@if($count)
    <p class="log-chips"><x-icon name="archive" /> {{ $count === 1 ? '1 account in the archive fits' : "{$count} accounts in the archive fit" }} “{{ $search }}”. <a href="{{ route('admin.archive.index', ['search' => $search]) }}">Look in the archive</a></p>
@endif
