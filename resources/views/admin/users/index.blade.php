@extends('layouts.app')

@section('title', 'Users')
@section('subtitle', 'Everyone with a MediQueue account')

@section('content')
<div class="toolbar">
    <x-filter table="#listTable" label="Filter users on this page" />
    <x-class-filter :action="route('admin.users.index')" :filtered="$filtered" />
</div>

<section class="card">
    <div class="card-head">
        <h2>All users</h2>
        <p>{{ $users->total() }} {{ $filtered ? 'found' : 'total' }}</p>
    </div>

    @if($users->isEmpty())
        <x-empty :icon="$filtered ? 'search' : 'users'" :title="$filtered ? 'No users found' : 'Nothing here yet'">
            <p>{{ $filtered ? 'No student matches this course and year.' : 'There are no registered users.' }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table" id="listTable">
                <thead>
                    <tr><th>User</th><th>Role</th><th>Email</th><th>Registered</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($users as $user)
                        <tr>
                            <td><x-person :name="$user->name ?? ''" :note="$user->email" /></td>
                            <td><x-role :value="$user->role" /></td>
                            <td><x-verified :value="$user->email_verified_at" /></td>
                            <td class="nowrap">{{ $user->created_at?->format('M d, Y') ?? '—' }}</td>
                            <td><a href="{{ route('admin.users.show', $user) }}" class="btn btn-secondary btn-sm">View</a></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        <x-empty icon="search" title="No matches on this page" data-filter-empty hidden><p>Try a different word.</p></x-empty>
        {{ $users->links('partials.pagination') }}
    @endif
</section>
@endsection
