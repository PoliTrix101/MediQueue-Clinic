@props(['name'])
@php
    $paths = [
        'alert' => '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16h.01"/>',
        'back' => '<path d="M19 12H5M11 6l-6 6 6 6"/>',
        'calendar' => '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
        'camera' => '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
        'chart' => '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>',
        'check' => '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.5"/>',
        'clock' => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
        'cross' => '<path d="M9.5 4h5v5.5h5.5v5h-5.5V20h-5v-5.5H4v-5h5.5z" fill="currentColor"/>',
        'eye' => '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
        'eye-off' => '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path d="m4 4 16 16"/>',
        'home' => '<path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
        'logout' => '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M3.5 12H15M11 8l4 4-4 4"/>',
        'menu' => '<path d="M4 7h16M4 12h16M4 17h16"/>',
        'next' => '<path d="m9 5 7 7-7 7"/>',
        'pill' => '<rect x="2.5" y="7.5" width="19" height="9" rx="4.5" transform="rotate(-45 12 12)"/><path d="m8.8 8.8 6.4 6.4"/>',
        'pin' => '<path d="M12 21s7-6 7-11.5a7 7 0 0 0-14 0C5 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
        'plus' => '<path d="M12 5v14M5 12h14"/>',
        'prev' => '<path d="m15 5-7 7 7 7"/>',
        'record' => '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>',
        'send' => '<path d="M4 12 20 4l-5 16-3.5-6.5z"/><path d="m11.5 13.5 8.5-9.5"/>',
        'search' => '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
        'settings' => '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
        'stethoscope' => '<path d="M6 3H4v6a5 5 0 0 0 10 0V3h-2M9 14v2a5 5 0 0 0 10 0v-2"/><circle cx="19" cy="11.5" r="2.5"/>',
        'student' => '<path d="m2 9 10-5 10 5-10 5zM6 11.5V16c3 3 9 3 12 0v-4.5M22 9v5"/>',
        'ticket' => '<path d="M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3zM14 7v2M14 11v2M14 15v2"/>',
        'user' => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/>',
        'users' => '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 2.8-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 15c2.2.7 3.5 2.3 3.5 5"/>',
    ];
@endphp
<svg {{ $attributes->class('icon') }} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{!! $paths[$name] ?? '' !!}</svg>
