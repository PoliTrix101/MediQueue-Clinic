@extends('layouts.app')

@section('title', 'Users')
@section('subtitle', 'Everyone with a MediQueue account')

@php
    $search = request('search');
    $link = fn (?string $tab) => route('admin.users.index', array_filter(['role' => $tab, 'search' => $search]));
    $noun = $role ? Str::lower(Str::singular($tabs[$role])) : 'user';
@endphp

@section('content')
<div class="page-bar">
    <nav class="tabs" aria-label="Kind of account">
        <a href="{{ $link(null) }}" class="tab" @if(! $role) aria-current="page" @endif>All <span>{{ $counts->sum() }}</span></a>
        @foreach($tabs as $tab => $label)
            <a href="{{ $link($tab) }}" class="tab" @if($tab === $role) aria-current="page" @endif>{{ $label }} <span>{{ $counts[$tab] ?? 0 }}</span></a>
        @endforeach
    </nav>
    <div class="row">
        <a href="{{ route('admin.registration.create') }}" class="btn btn-secondary"><x-icon name="plus" /> Staff account</a>
        <a href="{{ route('admin.nurses.create') }}" class="btn btn-secondary"><x-icon name="plus" /> Nurse account</a>
    </div>
</div>

<section class="log" aria-label="Accounts">
    <form method="GET" action="{{ route('admin.users.index') }}" class="toolbar log-filters">
        @if($role)
            <input type="hidden" name="role" value="{{ $role }}">
        @endif
        <div class="field log-search">
            <label for="search">Search</label>
            <div class="search">
                <x-icon name="search" />
                <input type="search" id="search" name="search" class="input" value="{{ $search }}" maxlength="100" placeholder="Name, email or school ID" autocomplete="off">
            </div>
        </div>
        {{-- Only students have a course and year --}}
        @if(in_array($role, [null, 'user'], true))
            <x-class-fields />
        @endif
        <button type="submit" class="btn btn-primary">Show</button>
    </form>

    <x-filter-chips route="admin.users.index" :filters="['search' => $search ? '“' . $search . '”' : null, 'course' => request('course'), 'year' => request('year')]" :keep="['role']" :total="$users->total()" :noun="$noun" />
    <x-in-archive :count="$inArchive" :search="$search" />

    @if($users->isEmpty())
        <x-empty icon="users" title="Nobody found">
            <p>{{ request()->anyFilled(['search', 'course', 'year']) ? 'No account fits this. Check the spelling, or take a filter off.' : 'There are no accounts of this kind yet.' }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table table-open">
                <thead>
                    <tr><th>User</th><th>Role</th><th>School ID</th><th>Logs in with</th><th class="cell-extra">Registered</th><th><span class="sr-only">Open</span></th></tr>
                </thead>
                <tbody>
                    @foreach($users as $user)
                        <tr>
                            <td><x-person :name="$user->name ?? ''" :note="$user->email" :href="route('admin.users.show', $user)" /></td>
                            <td><x-role :value="$user->role" /></td>
                            <td class="num nowrap">{{ $user->student?->student_id ?: '—' }}</td>
                            <td><x-login-way :user="$user" /></td>
                            <td class="nowrap cell-extra">{{ $user->created_at?->format('M j, Y') ?? '—' }}</td>
                            <td><x-icon name="next" /></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        {{ $users->links('partials.pagination') }}
    @endif
</section>
@endsection
