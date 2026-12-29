@extends('layouts.app')

@section('title', 'Game Medicines')
@section('subtitle', 'The books in Educational Horror Mode, and how players do')

@php
    $search = request('search');
    $link = fn (?string $sort) => route('admin.library.index', array_filter(['sort' => $sort, 'search' => $search]));
@endphp

@section('content')
<dl class="stats">
    <x-stat label="Medicines" :value="number_format($total)" icon="book" :note="$total > 10 ? 'Each run uses 10, by chance' : 'Each run uses all of them'" />
    <x-stat label="Players" :value="number_format($played->players)" icon="users" note="Finished at least one run" />
    <x-stat label="Runs" :value="number_format($played->runs)" icon="walk" note="Won or lost" />
    <x-stat label="Wins" :value="number_format($played->wins)" icon="check" :note="$played->runs ? round($played->wins / $played->runs * 100) . '% of all runs' : 'No runs yet'" />
</dl>

<div class="page-bar">
    <nav class="tabs" aria-label="Order of the books">
        <a href="{{ $link(null) }}" class="tab" @if(! $mostMissed) aria-current="page" @endif>A to Z</a>
        <a href="{{ $link('missed') }}" class="tab" @if($mostMissed) aria-current="page" @endif>Most missed first</a>
    </nav>
    <a href="{{ route('admin.library.create') }}" class="btn btn-primary"><x-icon name="plus" /> Add medicine</a>
</div>

<section class="log" aria-label="Medicines">
    <form method="GET" action="{{ route('admin.library.index') }}" class="toolbar log-filters">
        @if($mostMissed)
            <input type="hidden" name="sort" value="missed">
        @endif
        <div class="field log-search">
            <label for="search">Search</label>
            <div class="search">
                <x-icon name="search" />
                <input type="search" id="search" name="search" class="input" value="{{ $search }}" maxlength="100" placeholder="Name, drug class or what it does" autocomplete="off">
            </div>
        </div>
        <button type="submit" class="btn btn-primary">Show</button>
    </form>

    <x-filter-chips route="admin.library.index" :filters="['search' => $search ? '“' . $search . '”' : null]" :keep="['sort']" :total="$medicines->total()" noun="medicine" />

    @if($medicines->isEmpty())
        <x-empty icon="book" title="No medicine found"><p>Check the spelling, or add it to the game.</p></x-empty>
    @else
        <ul class="books">
            @foreach($medicines as $medicine)
                <li>
                    <x-book :medicine="$medicine">
                        <div class="book-foot">
                            <span>{{ $medicine->misses_sum_times ? 'Missed ' . number_format($medicine->misses_sum_times) . ' ' . Str::plural('time', (int) $medicine->misses_sum_times) : 'Never missed' }}</span>
                            <div class="row">
                                <a href="{{ route('admin.library.edit', $medicine) }}" class="btn btn-secondary btn-sm" aria-label="Edit {{ $medicine->name }}">Edit</a>
                                <form method="POST" action="{{ route('admin.library.destroy', $medicine) }}"
                                    data-confirm="Delete {{ $medicine->name }}?"
                                    data-confirm-text="It leaves the game, and what players missed about it is deleted too. This cannot be undone."
                                    data-confirm-button="Delete medicine">
                                    @csrf
                                    @method('DELETE')
                                    <button type="submit" class="btn btn-danger btn-sm" aria-label="Delete {{ $medicine->name }}">Delete</button>
                                </form>
                            </div>
                        </div>
                    </x-book>
                </li>
            @endforeach
        </ul>
        {{ $medicines->links('partials.pagination') }}
    @endif
</section>

<div class="halves">
    <section class="card">
        <div class="card-head"><h2>Most missed</h2><p>Wrong answers, or none in time</p></div>
        @if($missed->isEmpty())
            <x-empty icon="book" title="Nothing missed yet"><p>Medicines that players get wrong show up here.</p></x-empty>
        @else
            <x-graph-bars class="card-body" :rows="$missed->map(fn ($medicine) => ['label' => $medicine->name, 'value' => (int) $medicine->misses_sum_times, 'href' => route('admin.library.edit', $medicine)])->all()" name="Medicine" unit="miss" />
        @endif
    </section>

    <section class="card">
        <div class="card-head"><h2>Best scores</h2></div>
        @if($scores->isEmpty())
            <x-empty icon="chart" title="Nobody has played yet"><p>Scores show up here after the first run.</p></x-empty>
        @else
            <ol class="ranking">
                @foreach($scores as $score)
                    <li>
                        <x-person :name="$score->user->name" :note="$score->runs . ' ' . Str::plural('run', $score->runs) . ', ' . $score->wins . ' ' . Str::plural('win', $score->wins)" :photo="$score->user->student?->profile_photo" />
                        <div class="ranking-score">
                            <strong>{{ number_format($score->best_score) }}</strong>
                            <small>{{ $score->best_books }} {{ Str::plural('book', $score->best_books) }}</small>
                        </div>
                    </li>
                @endforeach
            </ol>
        @endif
    </section>
</div>
@endsection
