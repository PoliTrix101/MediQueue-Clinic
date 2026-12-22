@extends('layouts.app')

@section('title', 'Storage')
@section('subtitle', 'Medicines, supplies and equipment in the clinic')

@php($filtered = $search !== '' || $type || $status)

@section('content')
<dl class="stats">
    <x-stat label="All items" :value="$total" icon="pill" note="In the storage list" />
    <x-stat label="Low stock" :value="$low" icon="alert" note="Low or out of stock" />
    <x-stat label="Expiring soon" :value="$expiring" icon="clock" :note="'Within ' . \App\Models\StorageItem::EXPIRES_SOON_DAYS . ' days'" />
    <x-stat label="Expired" :value="$expired" icon="calendar" note="Do not give these out" />
</dl>

<form method="GET" action="{{ route('nurse.storage') }}" class="toolbar">
    <div class="search">
        <x-icon name="search" />
        <input type="search" name="search" class="input" value="{{ $search }}" placeholder="Name, use (e.g. headache) or location" aria-label="Search storage">
    </div>
    <div class="field">
        <label for="type">Type</label>
        <select id="type" name="type" class="input">
            <option value="">All types</option>
            @foreach(\App\Models\StorageItem::TYPES as $value => $label)
                <option value="{{ $value }}" @selected($type === $value)>{{ $label }}</option>
            @endforeach
        </select>
    </div>
    <div class="field">
        <label for="status">Status</label>
        <select id="status" name="status" class="input">
            <option value="">Any status</option>
            @foreach($statuses as $value => $label)
                <option value="{{ $value }}" @selected($status === $value)>{{ $label }}</option>
            @endforeach
        </select>
    </div>
    <button type="submit" class="btn btn-primary">Search</button>
    @if($filtered)
        <a href="{{ route('nurse.storage') }}" class="btn btn-secondary">Clear</a>
    @endif
</form>

<section class="card">
    <div class="card-head">
        <div>
            <h2>Storage list</h2>
            <p>{{ $items->total() }} found</p>
        </div>
        <a href="{{ route('nurse.storage.create') }}" class="btn btn-primary btn-sm"><x-icon name="plus" /> Add item</a>
    </div>

    @if($items->isEmpty())
        <x-empty icon="pill" :title="$filtered ? 'No items found' : 'Storage is empty'">
            <p>{{ $filtered ? 'Try another word or clear the filters.' : 'Add the medicines and supplies you keep in the clinic.' }}</p>
        </x-empty>
    @else
        <div class="table-wrap">
            <table class="table">
                <thead>
                    <tr><th>Item</th><th>Strength</th><th>Form</th><th>Type</th><th>Used for</th><th>Stock</th><th>Expiry date</th><th>Location</th><th>Action</th></tr>
                </thead>
                <tbody>
                    @foreach($items as $item)
                        <tr>
                            <td class="cell-text"><strong>{{ $item->name }}</strong>@if($item->other_names)<br><span class="small muted">{{ $item->other_names }}</span>@endif</td>
                            <td>{{ $item->strength_label ?: '—' }}</td>
                            <td>{{ $item->form }}</td>
                            <td>{{ \App\Models\StorageItem::TYPES[$item->type] }}</td>
                            <td class="cell-text">{{ Str::limit($item->used_for ?: '—', 60) }}</td>
                            <td><div class="stock"><span class="num">{{ number_format($item->quantity) }}</span> <x-stock-status :value="$item->stock_status" /></div></td>
                            <td><div class="stock"><span class="num nowrap">{{ $item->expires_on?->format('M d, Y') ?? '—' }}</span> @if($item->expiry_status)<x-stock-status :value="$item->expiry_status" />@endif</div></td>
                            <td>{{ $item->location ?: '—' }}</td>
                            <td><a href="{{ route('nurse.storage.show', $item) }}" class="btn btn-secondary btn-sm" aria-label="View {{ $item->title }}">View</a></td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        {{ $items->links('partials.pagination') }}
    @endif
</section>
@endsection
