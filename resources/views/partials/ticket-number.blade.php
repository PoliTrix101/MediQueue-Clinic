{{-- The stub of the next visit's ticket: the place in the queue. The values come from FindsNextVisit. --}}
@if($queue)
    <span>Your queue number</span>
    <strong>{{ $queue->queue_number }}</strong>
    <span class="small">{{ $appointment->isOnHold() ? 'On hold, please wait' : ($queue->status === 'in_consultation' ? 'It is your turn' : ($peopleAhead ? $peopleAhead . ' ahead of you' : 'You are next')) }}</span>
    @if($currentQueue && $currentQueue->isNot($queue))<span class="small">Now serving {{ $currentQueue->queue_number }}</span>@endif
@else
    <span>Queue number</span>
    <strong>—</strong>
    <span class="small">Given once approved</span>
@endif
