{{--
    Lying bars, one for each name, to compare them.
    Each row is ['label' => 'Monday', 'value' => 4], and can have a 'tone' (ok, warn, bad, info, none) and an 'href'.
--}}
@props(['rows', 'name', 'unit'])
@php
    $total = array_sum(array_column($rows, 'value'));
    $highest = max(1, ...array_column($rows, 'value'));
    $share = fn (int $value) => ($total ? round($value / $total * 100) : 0) . '%';
@endphp
<div {{ $attributes->class('graph') }}>
    <ul class="lying">
        @foreach($rows as $row)
            @php($link = $row['href'] ?? null)
            <li @unless($link) tabindex="0" @endunless>
                <span class="lying-name">@if($link)<a href="{{ $link }}">{{ $row['label'] }}</a>@else{{ $row['label'] }}@endif</span>
                <span class="lying-bar">
                    @if($row['value'])<i @class(['tone-' . ($row['tone'] ?? null) => isset($row['tone'])]) style="--long: {{ round($row['value'] / $highest, 4) }}"></i>@endif
                    <b>{{ number_format($row['value']) }}</b>
                </span>
                <span class="graph-tip" aria-hidden="true">
                    <span>{{ $row['label'] }}</span>
                    <strong>{{ number_format($row['value']) }} {{ Str::plural($unit, $row['value']) }}</strong>
                    <span>{{ $share($row['value']) }} of {{ number_format($total) }}</span>
                </span>
            </li>
        @endforeach
    </ul>

    <details class="graph-table">
        <summary>Show as a table</summary>
        <table>
            <thead><tr><th scope="col">{{ $name }}</th><th scope="col">{{ ucfirst(Str::plural($unit)) }}</th><th scope="col">Share</th></tr></thead>
            <tbody>
                @foreach($rows as $row)
                    <tr><th scope="row">{{ $row['label'] }}</th><td>{{ number_format($row['value']) }}</td><td>{{ $share($row['value']) }}</td></tr>
                @endforeach
            </tbody>
        </table>
    </details>
</div>
