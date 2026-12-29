{{-- Used to add a medicine to the game and to edit one. --}}
@extends('layouts.app')

@section('title', $medicine->exists ? 'Edit ' . $medicine->name : 'Add Medicine')
@section('subtitle', 'A book in Educational Horror Mode')

@section('content')
<x-back :href="route('admin.library.index')">Back to game medicines</x-back>

<div class="split">
    <form method="POST" action="{{ $medicine->exists ? route('admin.library.update', $medicine) : route('admin.library.store') }}" class="card">
        @csrf
        @if($medicine->exists) @method('PUT') @endif
        <div class="card-head"><h2>What the book says</h2></div>
        <div class="card-body">
            <div class="form-grid">
                <x-input name="name" label="Medicine name" :value="$medicine->name" maxlength="80" placeholder="e.g. Paracetamol" autocomplete="off" required />
                <x-input name="drug_class" label="Drug class" :value="$medicine->drug_class" maxlength="120" placeholder="e.g. Analgesic, antipyretic" autocomplete="off" required />
                <div class="span-all"><x-input name="definition" label="Answer in the game" :value="$medicine->definition" maxlength="120" placeholder="e.g. Reduces stomach acid production" hint="What the medicine does. Players have 5 seconds to find it, so keep it short." autocomplete="off" required /></div>
                <div class="span-all"><x-input name="common_use" label="Common use" :value="$medicine->common_use" maxlength="255" placeholder="e.g. Heartburn and stomach ulcers" hint="Only shown on the page of the book." autocomplete="off" required /></div>
            </div>
            <div class="form-actions">
                <a href="{{ route('admin.library.index') }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary">{{ $medicine->exists ? 'Save changes' : 'Add medicine' }}</button>
            </div>
        </div>
    </form>

    <aside class="stack" aria-label="Preview">
        <h2>This is the book</h2>
        <x-book :medicine="$medicine" preview />
        <p class="muted">It changes while you type. Players read it in the library, and must know the answer when the ghost asks.</p>
    </aside>
</div>
@endsection
