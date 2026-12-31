{{-- The way to the horror game for who is logged in: you stand before the gate of the college, a student says "Just go straight!", and at the end of
     the road is the door of the game. It is the walk of the login page (clinic-inside.blade.php), and arrive() in pov.js opens it.
     This page itself is what you see while that loads, and what the monitor in the clinic shows. --}}
@extends('layouts.base')

@section('title', 'College campus')

@php
    $sky = \App\Services\ClinicPictures::sky();
    $version = \App\Services\ClinicPictures::version();
    $home = route(auth()->user()->dashboardRoute());
@endphp

@section('body')
<div class="auth">
    <div class="auth-side" data-sky="{{ $sky }}">
        <x-brand />
        <div class="auth-text">
            <p class="auth-tagline">Just go straight.</p>
            <p>Walk through the gate. The horror game is at the end of the road.</p>
        </div>
    </div>

    <main class="auth-form login">
        <div>
            <h1 tabindex="-1">The horror game</h1>
            <p class="muted" role="status">Opening the campus…</p>
            <a href="{{ route('maze') }}" class="btn btn-primary btn-block">Skip the walk</a>
            <a href="{{ $home }}" class="btn btn-secondary btn-block">Back to dashboard</a>
        </div>
    </main>
</div>

@include('partials.clinic-inside')
@endsection

@push('scripts')
<script type="module">
    const inside = document.getElementById('inside');
    try {
        const { arrive } = await import(inside.dataset.script);
        await arrive(document.querySelector('.auth-side'));
        document.querySelector('.login [role=status]').textContent = 'It is behind the door at the end of the road.';
    } catch { // this browser cannot draw the campus, or it did not load: the game needs less
        location.replace(inside.dataset.maze);
    }
</script>
@endpush
