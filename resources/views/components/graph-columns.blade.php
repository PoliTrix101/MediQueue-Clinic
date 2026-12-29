{{--
    Standing bars, one for each month. A bar can have two parts, such as booked and walk-in.
    Each column is ['label' => 'September', 'values' => [12, 2]], in the order of $series.
--}}
@props(['columns', 'series', 'name', 'unit'])
@php
    $columns = array_map(fn (array $column) => $column + ['total' => array_sum($column['values'])], $columns);
    $highest = max(1, ...array_column($columns, 'total'));

    // Round numbers for the lines behind the bars, at most five of them: 0, 5, 10, 15.
    $size = 10 ** floor(log10($highest / 4));
    $step = (int) max(1, collect([1, 2, 5, 10])->first(fn (int $times) => $times * $size * 4 >= $highest) * $size);
    $top = (int) ceil($highest / $step) * $step;
    $count = fn (int $total) => number_format($total) . ' ' . Str::plural($unit, $total);
@endphp
<div {{ $attributes->class('graph') }}>
    <ul class="legend" aria-hidden="true">
        @foreach($series as $i => $label)
            <li class="series-{{ $i + 1 }}">{{ $label }}</li>
        @endforeach
    </ul>

    <div class="columns">
        <ol class="columns-lines" aria-hidden="true">
            @foreach(range(0, $top, $step) as $line)
                <li style="bottom: {{ round($line / $top * 100, 2) }}%"><span>{{ number_format($line) }}</span></li>
            @endforeach
        </ol>
        <ol class="columns-bars">
            @foreach($columns as $column)
                <li tabindex="0" style="--high: {{ round($column['total'] / $top, 4) }}">
                    <span class="sr-only">{{ $column['label'] }}: {{ $count($column['total']) }}</span>
                    <div class="columns-bar">
                        @if($column['total'] === $highest)<b aria-hidden="true">{{ number_format($highest) }}</b>@endif
                        @foreach(array_reverse($column['values'], true) as $i => $value)
                            @if($value)<i class="series-{{ $i + 1 }}" style="height: {{ round($value / $top * 100, 2) }}%"></i>@endif
                        @endforeach
                    </div>
                    <span class="columns-name" aria-hidden="true">{{ mb_substr($column['label'], 0, 1) }}<span>{{ mb_substr($column['label'], 1, 2) }}</span></span>
                    <div class="graph-tip" aria-hidden="true">
                        <span>{{ $column['label'] }}</span>
                        <strong>{{ $count($column['total']) }}</strong>
                        @if($column['total'])
                            @foreach($series as $i => $label)
                                <span class="series-{{ $i + 1 }}"><b>{{ number_format($column['values'][$i]) }}</b> {{ $label }}</span>
                            @endforeach
                        @endif
                    </div>
                </li>
            @endforeach
        </ol>
    </div>

    <details class="graph-table">
        <summary>Show as a table</summary>
        <table>
            <thead>
                <tr><th scope="col">{{ $name }}</th>@foreach($series as $label)<th scope="col">{{ $label }}</th>@endforeach<th scope="col">Total</th></tr>
            </thead>
            <tbody>
                @foreach($columns as $column)
                    <tr><th scope="row">{{ $column['label'] }}</th>@foreach($column['values'] as $value)<td>{{ number_format($value) }}</td>@endforeach<td>{{ number_format($column['total']) }}</td></tr>
                @endforeach
            </tbody>
        </table>
    </details>
</div>
