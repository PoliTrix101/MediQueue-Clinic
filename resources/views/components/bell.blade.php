{{-- The notification bell in the top bar of students and staff. Behaviour: js/mediqueue.js. --}}
@props(['user'])
@php $unread = $user->unreadNotifications()->count(); @endphp
<div class="bell" data-url="{{ route('student.notifications') }}" data-read-url="{{ route('student.notifications.read') }}" data-token="{{ csrf_token() }}">
    <button type="button" class="bell-button" aria-label="Notifications{{ $unread ? ", {$unread} new" : '' }}" aria-controls="notifications" aria-expanded="false">
        <x-icon name="bell" />
        <span class="bell-count" aria-hidden="true" @if(! $unread) hidden @endif>{{ $unread > 9 ? '9+' : $unread }}</span>
    </button>
    <section class="bell-panel" id="notifications" aria-label="Notifications" hidden>
        <h2>Notifications</h2>
        <div class="bell-body" tabindex="0">
            @include('partials.notification-list')
        </div>
    </section>
</div>
