@extends('layouts.app')

@section('title', 'Reschedule Appointment')
@section('subtitle', 'Move this visit to another date or time')

@section('content')
<x-back :href="route('nurse.appointments')">Back to appointments</x-back>

<div class="split">
    <section class="card">
        <div class="card-head"><h2>New date and time</h2></div>
        <form method="POST" action="{{ route('nurse.appointment.reschedule.save', $appointment->id) }}" class="card-body">
            @csrf
            <div class="form-grid">
                @include('partials.slot-fields')

                <p class="hint span-all">Need another day? Mark yourself as in on <a href="{{ route('nurse.schedule') }}">My Schedule</a> first.</p>

                <div class="field span-all">
                    <label for="reschedule_reason">Message to the student</label>
                    <textarea id="reschedule_reason" name="reschedule_reason" class="input" maxlength="255" aria-describedby="reschedule-hint" placeholder="e.g. The nurse has an emergency meeting">{{ old('reschedule_reason') }}</textarea>
                    <p class="hint" id="reschedule-hint">Optional. The student will see this with the new date and time.</p>
                    @error('reschedule_reason')<p class="field-error">{{ $message }}</p>@enderror
                </div>

                <div class="field span-all">
                    <label class="check"><input type="checkbox" name="send_sms" value="1" aria-describedby="sms-hint" @checked($canText && old('send_sms')) @disabled(! $canText)> <span>Also send a text message (SMS)</span></label>
                    <p class="hint" id="sms-hint">
                        @if(! $canText)
                            This student has no valid mobile number, so a text cannot be sent.
                        @elseif($smsTestMode)
                            Test mode: no real text is sent.
                        @else
                            For students without internet. The clinic phone sends it, using its load. Goes to {{ $appointment->student->contact_number }} with the new date and time only.
                        @endif
                    </p>
                </div>
            </div>
            <div class="form-actions">
                <a href="{{ route('nurse.appointments') }}" class="btn btn-secondary">Back</a>
                <button type="submit" class="btn btn-primary">Reschedule</button>
            </div>
        </form>
    </section>

    <aside class="card">
        <div class="card-head">
            <x-person :name="$appointment->student?->first_name . ' ' . $appointment->student?->last_name" :note="'ID: ' . ($appointment->student?->student_id ?? '—')" />
            <x-status :value="$appointment->shownStatus()" />
        </div>
        <dl class="card-body details details-list">
            <x-detail label="Current schedule" :value="$appointment->appointment_date->format('l, F j, Y') . ', ' . \Carbon\Carbon::parse($appointment->appointment_time)->format('g:i A')" />
            <x-detail label="Contact number" :value="$appointment->student?->contact_number" />
            <x-detail label="Reason for visit" :value="$appointment->reason" />
            <x-detail label="Queue number" :value="$appointment->queueTicket?->queue_number" />
        </dl>
    </aside>
</div>
@endsection
