@extends('layouts.app')

@section('title', 'Book Appointment')
@section('subtitle', 'Request a visit to the school clinic')

@section('content')
<div class="split">
    <section class="card">
        <div class="card-head"><h2>Appointment details</h2></div>
        <form method="POST" action="{{ route('student.appointments.store') }}" class="card-body">
            @csrf
            <div class="form-grid">
                <x-input name="appointment_date" label="Date" type="date" :min="date('Y-m-d')" hint="The clinic is open Monday to Friday." required />

                <fieldset class="field">
                    <legend>Time <span class="required" aria-hidden="true">*</span></legend>
                    <input type="hidden" id="appointment_time" name="appointment_time" value="{{ old('appointment_time') }}">
                    <div class="pair">
                        <select id="hour" class="input" aria-label="Hour" aria-describedby="time-hint" required>
                            <option value="">Hour</option>
                            <optgroup label="Morning">
                                @foreach([8, 9, 10, 11] as $hour)<option value="{{ $hour }}">{{ $hour }} AM</option>@endforeach
                            </optgroup>
                            <optgroup label="Afternoon">
                                @foreach([13, 14, 15, 16] as $hour)<option value="{{ $hour }}">{{ $hour - 12 }} PM</option>@endforeach
                            </optgroup>
                        </select>
                        <select id="minute" class="input" aria-label="Minute" aria-describedby="time-hint" required>
                            <option value="">Minute</option>
                            @for($minute = 0; $minute < 60; $minute++)<option value="{{ $minute }}">{{ sprintf('%02d', $minute) }}</option>@endfor
                        </select>
                    </div>
                    <p class="hint" id="time-hint">8:00–11:29 AM or 1:00–4:30 PM.</p>
                    @error('appointment_time')<p class="field-error">{{ $message }}</p>@enderror
                </fieldset>

                <div class="field span-all">
                    <label for="reason">Reason or health concern</label>
                    <textarea id="reason" name="reason" class="input" maxlength="1000" aria-describedby="reason-hint" placeholder="e.g. Headache since this morning">{{ old('reason') }}</textarea>
                    <p class="hint" id="reason-hint">A short description helps the nurse prepare.</p>
                    @error('reason')<p class="field-error">{{ $message }}</p>@enderror
                </div>
            </div>
            <div class="form-actions">
                <a href="{{ route('user.dashboard') }}" class="btn btn-secondary">Cancel</a>
                <button type="submit" class="btn btn-primary">Submit request</button>
            </div>
        </form>
    </section>

    <aside class="card">
        <div class="card-head"><h2>How it works</h2></div>
        <ol class="card-body steps">
            <li><strong>Choose a date and time</strong><span>Pick when you would like to visit.</span></li>
            <li><strong>Submit your request</strong><span>Tell us the reason for your visit.</span></li>
            <li><strong>Nurse review</strong><span>The clinic nurse reviews your appointment.</span></li>
            <li><strong>Get your queue number</strong><span>It is assigned once your request is approved.</span></li>
        </ol>
    </aside>
</div>
@endsection

@push('scripts')
<script>
(() => {
    const value = document.getElementById('appointment_time');
    const hour = document.getElementById('hour');
    const minute = document.getElementById('minute');

    // Last minute that can be booked in the hours that end early.
    const lastMinute = { 11: 29, 16: 30 };

    function update() {
        const last = lastMinute[hour.value] ?? 59;
        for (const option of minute.options) option.disabled = option.value !== '' && Number(option.value) > last;
        if (Number(minute.value) > last) minute.value = '';
        value.value = hour.value && minute.value ? `${hour.value.padStart(2, '0')}:${minute.value.padStart(2, '0')}` : '';
    }

    // Put the chosen time back after a validation error.
    if (value.value) {
        const [oldHour, oldMinute] = value.value.split(':').map(Number);
        hour.value = oldHour;
        minute.value = oldMinute;
    }

    hour.addEventListener('change', update);
    minute.addEventListener('change', update);
    update();
})();
</script>
@endpush
