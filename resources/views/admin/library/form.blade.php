{{-- Used to add a medicine to the game and to edit one. --}}
@extends('layouts.app')

@section('title', $medicine->exists ? 'Edit ' . $medicine->name : 'Add Medicine')
@section('subtitle', 'A book in Educational Horror Mode')

@section('content')
<x-back :href="route('admin.library.index')">Back to game medicines</x-back>

<form method="POST" action="{{ $medicine->exists ? route('admin.library.update', $medicine) : route('admin.library.store') }}" class="card">
    @csrf
    @if($medicine->exists) @method('PUT') @endif
    <div class="card-head"><h2>What the book says</h2></div>
    <div class="card-body">
        <div class="form-grid">
            <x-input name="name" label="Medicine name" :value="$medicine->name" maxlength="80" placeholder="e.g. Paracetamol" autocomplete="off" required />
            <x-input name="drug_class" label="Drug class" :value="$medicine->drug_class" maxlength="120" placeholder="e.g. Analgesic, antipyretic" autocomplete="off" required />
            <x-input name="definition" label="Definition" :value="$medicine->definition" maxlength="120" placeholder="e.g. Reduces stomach acid production" hint="This is the answer in the game. Players have 5 seconds, so keep it short." autocomplete="off" required />
            <x-input name="common_use" label="Common use" :value="$medicine->common_use" maxlength="255" placeholder="e.g. Heartburn and stomach ulcers" hint="Only shown on the page of the book." autocomplete="off" required />
        </div>
        <div class="form-actions">
            <a href="{{ route('admin.library.index') }}" class="btn btn-secondary">Cancel</a>
            <button type="submit" class="btn btn-primary">{{ $medicine->exists ? 'Save changes' : 'Add medicine' }}</button>
        </div>
    </div>
</form>
@endsection
