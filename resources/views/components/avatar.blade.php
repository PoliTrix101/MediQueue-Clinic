{{-- Photo when there is one and its file still exists, otherwise the first letters of the name. --}}
@props(['name' => '', 'photo' => null])
@if($photo && Storage::disk('public')->exists($photo))
    <img src="{{ asset('storage/' . $photo) }}" alt="" {{ $attributes->class('avatar') }}>
@else
    <span {{ $attributes->class('avatar') }} aria-hidden="true">{{ collect(preg_split('/\s+/', trim($name)))->take(2)->map(fn ($part) => mb_strtoupper(mb_substr($part, 0, 1)))->implode('') ?: '?' }}</span>
@endif
