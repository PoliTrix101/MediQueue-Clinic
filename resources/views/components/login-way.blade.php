{{-- How somebody logs in, and if they still have the password that the admin gave them. --}}
@props(['user'])
@if($user->role === 'user')
    School Google
@elseif($user->must_change_password)
    <span class="badge badge-warn">Temporary password</span>
@else
    Own password
@endif
