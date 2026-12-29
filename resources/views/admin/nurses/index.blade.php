@extends('layouts.app')

@section('title', 'Nurses')
@section('subtitle', 'Nurse accounts registered in MediQueue')

@section('content')
<div class="page-bar">
    @if($nurses->isNotEmpty())
        <x-filter table="#listTable" label="Filter nurses on this page" />
    @endif
    <a href="{{ route('admin.nurses.create') }}" class="btn btn-primary"><x-icon name="plus" /> New nurse account</a>
</div>

<section class="card">
    <div class="card-head">
        <h2>Registered nurses</h2>
        <p>{{ $nurses->total() }} total</p>
    </div>

    @if($nurses->isEmpty())
        <x-empty icon="stethoscope" title="No nurse accounts yet">
            <p>The clinic needs a nurse to approve visits and write records.</p>
            <a href="{{ route('admin.nurses.create') }}" class="btn btn-primary">Create the first one</a>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table table-open" id="listTable">
                <thead>
                    <tr><th>Nurse</th><th>Position</th><th>Now</th><th>Logs in with</th><th class="cell-extra">Registered</th><th><span class="sr-only">Open</span></th></tr>
                </thead>
                <tbody>
                    @foreach($nurses as $nurse)
                        <tr>
                            <td><x-person :name="$nurse->name ?? ''" :note="$nurse->email" :photo="$nurse->profile_photo" :href="route('admin.nurses.show', $nurse)" /></td>
                            <td>{{ $nurse->nurse_position ?: 'Nurse' }}</td>
                            <td><x-availability :value="$nurse->nurse_status" /></td>
                            <td><x-login-way :user="$nurse" /></td>
                            <td class="nowrap cell-extra">{{ $nurse->created_at?->format('M j, Y') ?? '—' }}</td>
                            <td><x-icon name="next" /></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        <x-empty icon="search" title="No matches on this page" data-filter-empty hidden><p>Try a different word.</p></x-empty>
        {{ $nurses->links('partials.pagination') }}
    @endif
</section>
@endsection
