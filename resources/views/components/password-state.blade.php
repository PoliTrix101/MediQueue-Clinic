@props(['temporary'])
<span class="badge {{ $temporary ? 'badge-warn' : 'badge-ok' }}">{{ $temporary ? 'Still temporary' : 'Set by staff' }}</span>
