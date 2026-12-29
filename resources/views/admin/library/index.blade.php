@extends('layouts.app')

@section('title', 'Game Medicines')
@section('subtitle', 'The books in Educational Horror Mode, and how players do')

@section('content')
<section class="card">
    <div class="card-head">
        <div>
            <h2>Medicines</h2>
            <p>{{ $medicines->total() }} in the game. {{ $medicines->total() > 10 ? 'Every run uses 10 of them, chosen by chance.' : 'A run uses all of them.' }}</p>
        </div>
        <a href="{{ route('admin.library.create') }}" class="btn btn-primary btn-sm"><x-icon name="plus" /> Add medicine</a>
    </div>

    <div class="table-wrap">
        <table class="table">
            <thead>
                <tr><th>Medicine</th><th>Drug class</th><th>Definition</th><th>Common use</th><th>Missed</th><th>Action</th></tr>
            </thead>
            <tbody>
                @foreach($medicines as $medicine)
                    <tr>
                        <td><strong>{{ $medicine->name }}</strong></td>
                        <td class="cell-text">{{ $medicine->drug_class }}</td>
                        <td class="cell-text">{{ $medicine->definition }}</td>
                        <td class="cell-text">{{ $medicine->common_use }}</td>
                        <td class="num">{{ number_format((int) $medicine->misses_sum_times) }}</td>
                        <td>
                            <div class="stock">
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
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>
    {{ $medicines->links('partials.pagination') }}
</section>

<div class="split">
    <section class="card">
        <div class="card-head"><h2>Best scores</h2></div>
        @if($scores->isEmpty())
            <x-empty icon="chart" title="Nobody has played yet"><p>Scores show up here after the first run.</p></x-empty>
        @else
            <div class="table-wrap">
                <table class="table">
                    <thead><tr><th>Player</th><th>Best score</th><th>Most books</th><th>Runs</th><th>Wins</th></tr></thead>
                    <tbody>
                        @foreach($scores as $score)
                            <tr>
                                <td><x-person :name="$score->user->name" :note="$score->user->email" :photo="$score->user->student?->profile_photo" /></td>
                                <td class="num"><strong>{{ number_format($score->best_score) }}</strong></td>
                                <td class="num">{{ $score->best_books }}</td>
                                <td class="num">{{ number_format($score->runs) }}</td>
                                <td class="num">{{ number_format($score->wins) }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        @endif
    </section>

    <section class="card">
        <div class="card-head"><h2>Most missed</h2></div>
        @if($missed->isEmpty())
            <x-empty icon="book" title="Nothing missed yet"><p>Medicines that players get wrong show up here.</p></x-empty>
        @else
            <dl class="card-body details details-list">
                @foreach($missed as $medicine)
                    <x-detail :label="$medicine->name" :value="$medicine->misses_sum_times . ' ' . Str::plural('time', (int) $medicine->misses_sum_times) . ', by ' . $medicine->misses_count . ' ' . Str::plural('player', $medicine->misses_count)" />
                @endforeach
            </dl>
        @endif
    </section>
</div>
@endsection
