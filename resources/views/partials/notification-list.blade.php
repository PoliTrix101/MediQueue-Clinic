{{-- The newest notifications of $user. js/mediqueue.js fetches this again to keep the bell up to date. --}}
@php
    $looks = \App\Notifications\VisitUpdated::LOOKS + \App\Notifications\StudentAction::LOOKS;
    $notifications = $user->notifications()->limit(20)->get();
@endphp
<div data-unread="{{ $user->unreadNotifications()->count() }}">
    @if($notifications->isEmpty())
        <x-empty icon="bell" title="No notifications yet">
            <p>{{ $user->role === 'nurse' ? 'You will see it here when somebody books or cancels a visit.' : 'You will see it here when the nurse approves, moves or cancels your visit.' }}</p>
        </x-empty>
    @else
        <ul class="bell-list">
            @foreach($notifications as $notification)
                @php $look = $looks[$notification->data['event']] ?? ['icon' => 'bell', 'route' => 'student.appointments']; @endphp
                <li>
                    <a href="{{ route($look['route']) }}" @class(['bell-item', 'is-new' => $notification->unread(), 'is-bad' => $notification->data['event'] === 'cancelled'])>
                        <x-icon :name="$look['icon']" />
                        <div>
                            <strong>{{ $notification->data['title'] }}@if($notification->unread()) <span class="sr-only">(new)</span>@endif</strong>
                            <p>{{ $notification->data['text'] }}</p>
                            @if($notification->data['message'])<p>Message: {{ $notification->data['message'] }}</p>@endif
                            <time datetime="{{ $notification->created_at->toIso8601String() }}">{{ $notification->created_at->diffForHumans() }}</time>
                        </div>
                    </a>
                </li>
            @endforeach
        </ul>
    @endif
</div>
