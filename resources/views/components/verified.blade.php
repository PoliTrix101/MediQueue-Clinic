@props(['value'])
<span class="badge {{ $value ? 'badge-ok' : 'badge-warn' }}">{{ $value ? 'Verified' : 'Not verified' }}</span>
