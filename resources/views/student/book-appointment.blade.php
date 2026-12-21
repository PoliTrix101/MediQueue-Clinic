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
                <div class="field">
                    <label for="date-button" id="date-label">Date <span class="required" aria-hidden="true">*</span></label>
                    <input type="hidden" id="appointment_date" name="appointment_date" value="{{ old('appointment_date') }}">
                    <div class="picker" id="picker">
                        <button type="button" class="input picker-button" id="date-button" aria-labelledby="date-label date-text" aria-describedby="date-hint" aria-expanded="false" aria-controls="date-panel">
                            <span id="date-text">Choose a date</span>
                            <x-icon name="calendar" />
                        </button>
                        <div class="picker-panel" id="date-panel" role="group" aria-label="Choose a date" hidden>
                            <div class="picker-head">
                                <strong id="picker-month" aria-live="polite"></strong>
                                <div class="row">
                                    <button type="button" class="btn btn-secondary btn-sm" id="picker-prev" aria-label="Previous month"><x-icon name="prev" /></button>
                                    <button type="button" class="btn btn-secondary btn-sm" id="picker-next" aria-label="Next month"><x-icon name="next" /></button>
                                </div>
                            </div>
                            <div class="weekdays" aria-hidden="true">
                                @foreach(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as $day)<span>{{ $day }}</span>@endforeach
                            </div>
                            <div class="picker-days" id="picker-days"></div>
                            <div class="picker-legend">
                                <span class="is-in">Nurse available</span>
                                <span class="is-out">Nurse out</span>
                                <span>No schedule</span>
                            </div>
                        </div>
                    </div>
                    <p class="hint" id="date-hint" aria-live="polite">{{ $availability->contains(fn ($nurses) => $nurses->isNotEmpty())
                        ? 'You can only choose a day when a nurse is available.'
                        : 'The nurse has not posted any available days yet. Please check again later.' }}</p>
                    @error('appointment_date')<p class="field-error">{{ $message }}</p>@enderror
                </div>

                <div class="field">
                    <label for="appointment_time">Time <span class="required" aria-hidden="true">*</span></label>
                    <select id="appointment_time" name="appointment_time" class="input" aria-describedby="time-hint booked-hint" required>
                        <option value="">Choose a time</option>
                        @foreach(collect(\App\Models\Appointment::SLOTS)->groupBy(fn ($slot) => $slot < '12:00' ? 'Morning' : 'Afternoon') as $part => $slots)
                            <optgroup label="{{ $part }}">
                                @foreach($slots as $slot)<option value="{{ $slot }}" @selected(old('appointment_time') === $slot)>{{ \Carbon\Carbon::parse($slot)->format('g:i A') }}</option>@endforeach
                            </optgroup>
                        @endforeach
                    </select>
                    <p class="hint" id="time-hint">Each visit is 30 minutes, one student at a time.</p>
                    <p class="hint" id="booked-hint" aria-live="polite">Choose a date to see which times are already booked.</p>
                    @error('appointment_time')<p class="field-error">{{ $message }}</p>@enderror
                </div>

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
            <li><strong>Choose a date and time</strong><span>Pick a day when a nurse is available.</span></li>
            <li><strong>Submit your request</strong><span>Tell us the reason for your visit.</span></li>
            <li><strong>Nurse review</strong><span>The clinic nurse reviews your appointment.</span></li>
            <li><strong>Get your queue number</strong><span>It is assigned once your request is approved.</span></li>
        </ol>
    </aside>
</div>
@endsection

@push('scripts')
<script>
/* Date: only the days when a nurse is in can be chosen */
(() => {
    const today = @json(today()->toDateString());
    // Each scheduled date with the names of the nurses who are in. No names means the nurse is out.
    const nurses = @json((object) $availability->all());
    const isOpen = (key) => nurses[key]?.length > 0;

    const picker = document.getElementById('picker');
    const value = document.getElementById('appointment_date');
    const button = document.getElementById('date-button');
    const panel = document.getElementById('date-panel');
    const days = document.getElementById('picker-days');
    const previous = document.getElementById('picker-prev');
    const pad = (number) => String(number).padStart(2, '0');
    const parse = (key) => { const [year, month, day] = key.split('-').map(Number); return new Date(year, month - 1, day); };
    const longDate = (key) => parse(key).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    // After a validation error the chosen date is put back, unless the nurse is no longer in.
    if (!isOpen(value.value)) value.value = '';

    // Start on the month of the chosen date, or else of the first available one.
    const month = parse(value.value || Object.keys(nurses).sort().find(isOpen) || today);
    month.setDate(1);

    function showChoice() {
        if (!value.value) return;
        document.getElementById('date-text').textContent = parse(value.value).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
        document.getElementById('date-hint').textContent = `Available: ${nurses[value.value].join(', ')}`;
    }

    function toggle(open) {
        panel.hidden = !open;
        button.setAttribute('aria-expanded', String(open));
        if (open) render();
    }

    function render() {
        const prefix = `${month.getFullYear()}-${pad(month.getMonth() + 1)}`;
        document.getElementById('picker-month').textContent = month.toLocaleDateString('en', { month: 'long', year: 'numeric' });
        previous.disabled = prefix <= today.slice(0, 7);
        days.replaceChildren();

        const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
        for (let number = 1; number <= count; number++) {
            const key = `${prefix}-${pad(number)}`;
            const day = document.createElement('button');
            day.type = 'button';
            day.textContent = number;
            day.disabled = !isOpen(key);
            if (number === 1) day.style.gridColumnStart = month.getDay() + 1;
            if (key === today) day.setAttribute('aria-current', 'date');

            const status = key < today ? 'past' : isOpen(key) ? 'nurse available' : nurses[key] ? 'nurse out' : 'no schedule';
            day.setAttribute('aria-label', `${longDate(key)}, ${status}`);
            day.title = status[0].toUpperCase() + status.slice(1);
            if (status === 'nurse available') day.className = 'is-in';
            if (status === 'nurse out') day.className = 'is-out';
            day.setAttribute('aria-pressed', String(key === value.value));

            day.addEventListener('click', () => {
                value.value = key;
                value.dispatchEvent(new Event('change'));
                showChoice();
                toggle(false);
                button.focus();
            });
            days.append(day);
        }
    }

    const move = (step) => { month.setMonth(month.getMonth() + step); render(); };
    previous.addEventListener('click', () => move(-1));
    document.getElementById('picker-next').addEventListener('click', () => move(1));
    button.addEventListener('click', () => toggle(panel.hidden));
    document.addEventListener('click', (event) => { if (!picker.contains(event.target)) toggle(false); });
    picker.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !panel.hidden) { toggle(false); button.focus(); }
    });

    // A hidden field cannot be "required", so ask for the date here.
    value.form.addEventListener('submit', (event) => {
        if (value.value) return;
        event.preventDefault();
        toggle(true);
        button.focus();
    });

    showChoice();
})();

/* Time: the times other students have booked are listed and cannot be chosen */
(() => {
    // Each date with its booked times, like { '2026-03-11': ['08:00', '09:30'] }.
    const booked = @json((object) $booked->all());

    const date = document.getElementById('appointment_date');
    const time = document.getElementById('appointment_time');
    const slots = [...time.options].filter((option) => option.value).map((option) => ({ option, label: option.textContent }));

    function update() {
        if (!date.value) return;
        const taken = booked[date.value] ?? [];

        for (const { option, label } of slots) {
            option.disabled = taken.includes(option.value);
            option.textContent = option.disabled ? `${label} (booked)` : label;
        }
        if (time.selectedOptions[0]?.disabled) time.value = '';

        const names = slots.filter(({ option }) => option.disabled).map(({ label }) => label);
        document.getElementById('booked-hint').textContent =
            names.length === slots.length ? 'This day is fully booked. Please choose another date.'
            : names.length ? `Already booked: ${names.join(', ')}`
            : 'No times are booked on this day yet.';
    }

    date.addEventListener('change', update);
    update();
})();
</script>
@endpush
