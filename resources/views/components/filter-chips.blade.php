{{--
    What a list is filtered by now. Each filter can be taken off by itself.
    $filters: the name in the address => what to show. $keep: names that stay, such as the open tab.
--}}
@props(['route', 'filters', 'total', 'noun', 'keep' => []])
@php
    $filters = collect($filters)->filter();
    $link = fn (array $off) => route($route, array_filter(request()->only([...$filters->keys()->diff($off), ...$keep]), 'filled'));
@endphp
@if($filters->isNotEmpty())
    <div class="log-chips">
        <span>{{ $total }} {{ Str::plural($noun, $total) }} for</span>
        @foreach($filters as $name => $label)
            <a href="{{ $link([$name]) }}" class="chip" aria-label="Remove the filter {{ $label }}">{{ $label }} <x-icon name="close" /></a>
        @endforeach
        <a href="{{ $link($filters->keys()->all()) }}">Clear all</a>
    </div>
@endif
