@extends('layouts.app')

@section('title', 'Book Appointment')
@section('subtitle', 'Request a visit to the school clinic')

@section('content')
@if($openVisit)
    <div class="alert" role="status"><x-icon name="calendar" /> <span><strong>You already have a visit on {{ $openVisit->appointment_date->format('l, F j') }} at {{ \Carbon\Carbon::parse($openVisit->appointment_time)->format('g:i A') }}.</strong> You can book again after it is finished or cancelled. <a href="{{ route('student.appointments') }}">See my appointments</a></span></div>
@endif

<div class="split">
    <section class="card">
        <div class="card-head"><h2>Appointment details</h2></div>
        <form method="POST" action="{{ route('student.appointments.store') }}" class="card-body">
            @csrf
            <div class="form-grid">
                @include('partials.slot-fields')

                <div class="field span-all">
                    <label for="reason">Reason or health concern</label>
                    <textarea id="reason" name="reason" class="input" maxlength="1000" aria-describedby="reason-hint" placeholder="e.g. Headache since this morning">{{ old('reason') }}</textarea>
                    <p class="hint" id="reason-hint">A short description helps the nurse prepare.</p>
                    @error('reason')<p class="field-error">{{ $message }}</p>@enderror
                </div>
            </div>
            <div class="form-actions">
                <a href="{{ route('user.dashboard') }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary" @disabled($openVisit)>Submit request</button>
            </div>
        </form>
    </section>

    <aside class="card">
        <div class="card-head"><h2>How it works</h2></div>
        <ol class="card-body steps">
            <li><strong>Choose a date and time</strong><span>Pick a day when a nurse is available.</span></li>
            <li><strong>Submit your request</strong><span>Tell us the reason for your visit.</span></li>
            <li><strong>Nurse review</strong><span>The clinic nurse reviews your appointment.</span></li>
            <li><strong>Get your queue number</strong><span>You get it once your request is approved. It follows your appointment time.</span></li>
        </ol>
    </aside>
</div>
@endsection
