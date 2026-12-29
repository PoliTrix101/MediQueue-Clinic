@props(['user'])
<form method="POST" action="{{ route('admin.archive.destroy', $user) }}" data-confirm="Restore the account of {{ $user->name }}?" data-confirm-text="They can log in again and are back in the lists. Visits that were cancelled stay cancelled." data-confirm-button="Restore account" data-confirm-safe>
    @csrf
    @method('DELETE')
    <button type="submit" {{ $attributes->class('btn') }} aria-label="Restore {{ $user->name }}"><x-icon name="undo" /> Restore</button>
</form>
