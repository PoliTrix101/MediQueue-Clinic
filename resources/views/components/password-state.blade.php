@props(['temporary', 'owner' => 'staff'])
<span class="badge {{ $temporary ? 'badge-warn' : 'badge-ok' }}">{{ $temporary ? 'Still temporary' : "Set by {$owner}" }}</span>
