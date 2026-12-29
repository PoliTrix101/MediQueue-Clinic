@extends('layouts.app')

@section('title', 'Archive')
@section('subtitle', 'Accounts of people who left LLCC. Nothing is deleted.')

@php
    $search = request('search');
    $link = fn (string $to) => route('admin.archive.index', array_filter(['show' => $to === 'now' ? null : $to, 'search' => $search]));
@endphp

@section('content')
<nav class="tabs" aria-label="Which accounts">
    @foreach($tabs as $to => $label)
        <a href="{{ $link($to) }}" class="tab" @if($to === $tab) aria-current="page" @endif>{{ $label }} <span>{{ $counts[$to] }}</span></a>
    @endforeach
</nav>

<section class="log" aria-label="{{ $tabs[$tab] }}">
    <form method="GET" action="{{ route('admin.archive.index') }}" class="toolbar log-filters">
        @if($tab !== 'now')
            <input type="hidden" name="show" value="{{ $tab }}">
        @endif
        <div class="field log-search">
            <label for="search">Search</label>
            <div class="search">
                <x-icon name="search" />
                <input type="search" id="search" name="search" class="input" value="{{ $search }}" maxlength="100" placeholder="Name, email or school ID" autocomplete="off">
            </div>
        </div>
        <button type="submit" class="btn btn-primary">Show</button>
    </form>

    <x-filter-chips route="admin.archive.index" :filters="['search' => $search ? '“' . $search . '”' : null]" :keep="['show']" :total="$entries->total()" noun="account" />

    @if($entries->isEmpty())
        <x-empty icon="archive" :title="$search ? 'Nobody found' : ['now' => 'The archive is empty', 'restored' => 'Nobody was restored yet', 'all' => 'No history yet'][$tab]">
            <p>{{ $search ? 'Check the spelling, or look in another tab.' : 'When a student, staff member or nurse leaves, open their details and choose Archive account.' }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr><th>Person</th><th>Why</th><th>Archived</th><th>{{ $tab === 'now' ? 'Action' : 'Restored' }}</th></tr>
                </thead>
                <tbody>
                    @foreach($entries as $entry)
                        <tr>
                            <td>
                                <x-person :name="$entry->user->name ?? ''" :note="$entry->user->email" :photo="$entry->user->role === 'nurse' ? $entry->user->profile_photo : $entry->user->student?->profile_photo" :href="route('admin.users.show', $entry->user)" />
                            </td>
                            <td class="cell-text">
                                <div><x-role :value="$entry->user->role" /> {{ $entry->reason }}@if($entry->note)<small class="cell-note">{{ $entry->note }}</small>@endif</div>
                            </td>
                            <td><div>{{ $entry->archived_at->format('M j, Y') }}<small class="cell-note">{{ $entry->archived_at->format('g:i A') }}{{ $entry->archivedBy ? ' by ' . $entry->archivedBy->name : '' }}</small></div></td>
                            <td>
                                @if($entry->restored_at)
                                    <div>{{ $entry->restored_at->format('M j, Y') }}<small class="cell-note">{{ $entry->restored_at->format('g:i A') }}{{ $entry->restoredBy ? ' by ' . $entry->restoredBy->name : '' }}</small></div>
                                @else
                                    <x-restore-account :user="$entry->user" class="btn-secondary btn-sm" />
                                @endif
                            </td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        {{ $entries->links('partials.pagination') }}
    @endif
</section>
@endsection
