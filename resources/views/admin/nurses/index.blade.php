@extends('layouts.app')

@section('title', 'Nurses')
@section('subtitle', 'Nurse accounts registered in MediQueue')

@section('content')
<x-filter table="#listTable" label="Filter nurses on this page" />

<section class="card">
    <div class="card-head">
        <h2>Registered nurses</h2>
        <p>{{ $nurses->total() }} total</p>
    </div>

    @if($nurses->isEmpty())
        <x-empty icon="stethoscope" title="Nothing here yet"><p>There are no nurse accounts.</p></x-empty>
    @else
        <div class="table-wrap">
            <table class="table" id="listTable">
                <thead>
                    <tr><th>Nurse</th><th>Position</th><th>Email</th><th>Registered</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($nurses as $nurse)
                        <tr>
                            <td><x-person :name="$nurse->name ?? ''" :note="$nurse->email" :photo="$nurse->profile_photo" /></td>
                            <td>{{ $nurse->nurse_position ?: 'Nurse' }}</td>
                            <td><x-verified :value="$nurse->email_verified_at" /></td>
                            <td class="nowrap">{{ $nurse->created_at?->format('M d, Y') ?? '—' }}</td>
                            <td><a href="{{ route('admin.nurses.show', $nurse) }}" class="btn btn-secondary btn-sm">View</a></td>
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
