{{-- The date in the margin of a logbook page. --}}
@props(['date', 'tag' => 'div'])
<{{ $tag }} class="log-date">
    <strong>{{ $date->format('j') }}</strong>
    <span>{{ $date->format('F Y') }}</span>
    <small>{{ $date->isToday() ? 'Today' : ($date->isYesterday() ? 'Yesterday' : $date->format('l')) }}</small>
</{{ $tag }}>
