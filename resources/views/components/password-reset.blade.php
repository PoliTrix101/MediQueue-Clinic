{{-- For staff and nurses who lost their password. $owner: "staff" or "nurse". --}}
@props(['user', 'owner'])
<section class="card">
    <div class="card-head">
        <h2>Password</h2>
        <x-password-state :temporary="$user->must_change_password" :owner="$owner" />
    </div>
    <div class="card-body">
        <p class="muted">{{ $user->must_change_password ? 'They must set their own password the next time they log in.' : 'Nobody else can see it. If they forgot it, give them a new temporary one.' }}</p>
        <form method="POST" action="{{ route('admin.users.temporary-password', $user) }}" class="form-actions" data-confirm="Create a new temporary password?" data-confirm-text="The password {{ $user->name }} uses now will stop working." data-confirm-button="Create password" data-confirm-safe>
            @csrf
            <button type="submit" class="btn btn-secondary">New temporary password</button>
        </form>
    </div>
</section>
