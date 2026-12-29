{{-- Over the details of an account in the archive: why it is there, and the way back. --}}
@props(['user'])
@if($user?->isArchived())
    @php($entry = $user->currentArchive)
    <section class="card archived">
        <x-icon name="archive" />
        <div>
            <h2>In the archive since {{ $user->archived_at->format('F j, Y') }}</h2>
            <p>{{ $entry?->reason ?? 'No reason written' }}{{ $entry?->archivedBy ? ', archived by ' . $entry->archivedBy->name : '' }}. {{ Str::before($user->name, ' ') }} cannot log in and is not in any list. The clinic records are kept.</p>
            @if($entry?->note)<p>“{{ $entry->note }}”</p>@endif
        </div>
        <x-restore-account :user="$user" class="btn-primary" />
    </section>
@endif
