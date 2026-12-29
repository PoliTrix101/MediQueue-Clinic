@extends('layouts.app')

@section('title', 'My Schedule')
@section('subtitle', 'Students can only book on days when a nurse is in')

@section('content')
@include('nurse.schedule-alerts')

<section class="card">
    <div class="card-head">
        <div>
            <h2>My weekly days</h2>
            <p>The days you are in every week. You set them once, and they go on by themselves.</p>
        </div>
    </div>
    <form method="POST" action="{{ route('nurse.schedule.weekly') }}" class="card-body">
        @csrf
        <fieldset>
            <legend class="sr-only">The days you are in every week</legend>
            <div class="choices week-choices">
                @foreach(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as $day)
                    <label class="choice"><input type="checkbox" name="days[]" value="{{ $loop->iteration }}" @checked(in_array($loop->iteration, $nurse->weekly_days ?? \App\Services\ClinicSchedule::USUAL_DAYS, true))><strong>{{ $day }}</strong></label>
                @endforeach
            </div>
        </fieldset>
        <div class="form-actions week-actions">
            @if($nurse->weekly_days === null)<p class="hint"><strong>Not saved yet.</strong> Check the days, then press the button.</p>@endif
            <button type="submit" class="btn btn-primary">Save weekly days</button>
        </div>
    </form>
</section>

<div class="split">
<section class="card">
    <div class="card-head">
        <h2 id="monthYear" aria-live="polite"></h2>
        <div class="row">
            <button type="button" class="btn btn-secondary btn-sm" id="prevMonth" aria-label="Previous month"><x-icon name="prev" /></button>
            <button type="button" class="btn btn-secondary btn-sm" id="thisMonth">Today</button>
            <button type="button" class="btn btn-secondary btn-sm" id="nextMonth" aria-label="Next month"><x-icon name="next" /></button>
        </div>
    </div>
    <div class="card-body">
        <div class="weekdays" aria-hidden="true">
            @foreach(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as $day)<span>{{ $day }}</span>@endforeach
        </div>
        <div class="calendar" id="calendar"></div>
        <p class="hint calendar-hint">Click a date to change only that day, for example when you are sick, or come in on a Saturday or a holiday.</p>
        <div class="legend">
            <x-availability value="in" />
            <x-availability value="out" />
            <span class="badge badge-none">Day off – clinic closed</span>
        </div>
    </div>
</section>

<section class="card">
    <div class="card-head">
        <div>
            <h2>Days off</h2>
            <p>Holidays and other days when the clinic is closed, for all nurses.</p>
        </div>
    </div>
    @if($daysOff->isEmpty())
        <x-empty icon="calendar" title="No days off yet"><p>Add a holiday below, or all the usual ones at once.</p></x-empty>
    @else
        <ul class="list days-off">
            @foreach($daysOff->take(4) as $day)@include('nurse.day-off')@endforeach
        </ul>
        @if($daysOff->count() > 4)
            <details class="more-days-off">
                <summary>Show {{ $daysOff->count() - 4 }} more</summary>
                <ul class="list days-off">
                    @foreach($daysOff->skip(4) as $day)@include('nurse.day-off')@endforeach
                </ul>
            </details>
        @endif
    @endif
    <form method="POST" action="{{ route('nurse.days-off.store') }}" class="card-body day-off-form" data-once>
        @csrf
        <h3>Add a day off</h3>
        <div class="field">
            <label for="day-off-name">Reason <span class="required" aria-hidden="true">*</span></label>
            <input id="day-off-name" name="name" class="input" maxlength="60" value="{{ old('name') }}" placeholder="e.g. Good Friday" required>
            @error('name')<p class="field-error">{{ $message }}</p>@enderror
        </div>
        <div class="field">
            <label for="first-date">First day <span class="required" aria-hidden="true">*</span></label>
            <input type="date" id="first-date" name="first_date" class="input" min="{{ today()->toDateString() }}" value="{{ old('first_date') }}" required>
            @error('first_date')<p class="field-error">{{ $message }}</p>@enderror
        </div>
        <div class="field">
            <label for="last-date">Last day</label>
            <input type="date" id="last-date" name="last_date" class="input" min="{{ today()->toDateString() }}" value="{{ old('last_date') }}" aria-describedby="last-date-hint">
            <p class="hint" id="last-date-hint">Leave it empty for one day.</p>
            @error('last_date')<p class="field-error">{{ $message }}</p>@enderror
        </div>
        <button type="submit" class="btn btn-primary btn-block">Add day off</button>
    </form>
    <form method="POST" action="{{ route('nurse.days-off.holidays') }}" class="card-body holidays-form" data-once>
        @csrf
        <button type="submit" class="btn btn-secondary btn-block" aria-describedby="holidays-hint">Add the usual holidays</button>
        <p class="hint" id="holidays-hint">Christmas, Labor Day and others with a fixed day. Add Holy Week, Eid and local holidays yourself, because their dates change.</p>
    </form>
</section>
</div>

<dialog class="dialog" id="scheduleDialog" aria-labelledby="scheduleTitle">
    <h2 id="scheduleTitle"></h2>
    <p id="dayOffText" hidden></p>
    <form method="POST" action="{{ route('nurse.schedule.save') }}">
        @csrf
        <input type="hidden" name="schedule_date" id="scheduleDate">
        <fieldset class="field">
            <legend>Will you be at the clinic?</legend>
            <div class="choices">
                <label class="choice"><input type="radio" name="status" value="in" checked><strong>In</strong><small>Available</small></label>
                <label class="choice"><input type="radio" name="status" value="out"><strong>Out</strong><small>Unavailable</small></label>
                <label class="choice" id="usual"><input type="radio" name="status" value="weekly"><strong></strong><small></small></label>
            </div>
        </fieldset>
        <div class="form-actions">
            <button type="button" class="btn btn-secondary" data-close>Cancel</button>
            <button type="submit" class="btn btn-primary">Save schedule</button>
        </div>
    </form>
</dialog>
@endsection

@push('scripts')
<script>
(() => {
    const saved = @json((object) $dates->all());
    // The days of every week, 1 (Monday) to 7 (Sunday), and null until the nurse has chosen them.
    const weekly = @json($nurse->weekly_days);
    const daysOff = @json($daysOff->map(fn ($day) => ['name' => $day->name, 'first' => $day->first_date->toDateString(), 'last' => $day->last_date->toDateString()]));
    const today = @json(today()->toDateString());
    const calendar = document.getElementById('calendar');
    const dialog = document.getElementById('scheduleDialog');
    const pad = (number) => String(number).padStart(2, '0');
    const key = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const longDate = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    // Always day 1, so moving between months never skips a short one.
    const firstOfThisMonth = () => { const date = new Date(); date.setDate(1); return date; };
    let month = firstOfThisMonth();

    const isWeekly = (date) => weekly?.includes(date.getDay() || 7);
    // A date that was changed counts more than the weekly days, and those say nothing about the past.
    const statusOf = (date) => saved[key(date)] ?? (key(date) >= today && isWeekly(date) ? 'in' : undefined);
    const dayOff = (date) => daysOff.find(({ first, last }) => first <= key(date) && key(date) <= last)?.name;

    function openDay(date) {
        document.getElementById('scheduleTitle').textContent = longDate.format(date);
        document.getElementById('scheduleDate').value = key(date);

        const off = dayOff(date);
        const text = document.getElementById('dayOffText');
        text.hidden = !off;
        text.textContent = off ? `This is a day off: ${off}. Choose In if you come to the clinic anyway.` : '';

        // The third choice takes a change back: to the day off, or else to the weekly days.
        const usual = document.getElementById('usual');
        usual.hidden = !off && !weekly;
        usual.querySelector('strong').textContent = off ? 'Day off' : 'As usual';
        usual.querySelector('small').textContent = off ? 'Clinic closed' : `${isWeekly(date) ? 'In' : 'Not in'} on ${date.toLocaleDateString('en', { weekday: 'long' })}s`;

        dialog.querySelector(`[value="${saved[key(date)] ?? (usual.hidden ? 'in' : 'weekly')}"]`).checked = true;
        dialog.showModal();
    }

    function render() {
        document.getElementById('monthYear').textContent = month.toLocaleDateString('en', { month: 'long', year: 'numeric' });
        calendar.replaceChildren();

        const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
        for (let day = 1; day <= days; day++) {
            const date = new Date(month.getFullYear(), month.getMonth(), day);
            const status = statusOf(date);
            const closed = !saved[key(date)] && dayOff(date);

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'day';
            button.setAttribute('aria-label', longDate.format(date) + (closed ? `, day off: ${closed}` : status ? `, ${status}` : ', not set'));
            if (day === 1) button.style.gridColumnStart = date.getDay() + 1;
            if (key(date) === today) button.classList.add('today');
            if (key(date) < today) button.classList.add('is-past');
            button.disabled = key(date) < today;

            const number = document.createElement('time');
            number.textContent = day;
            button.append(number);

            if (closed || status) {
                const badge = document.createElement('span');
                badge.className = `badge ${closed ? 'badge-none' : status === 'in' ? 'badge-ok' : 'badge-bad'}`;
                badge.textContent = closed ? 'Off' : status === 'in' ? 'In' : 'Out';
                button.append(badge);
            }
            if (closed) button.title = closed;

            button.addEventListener('click', () => openDay(date));
            calendar.append(button);
        }
    }

    const move = (step) => { month.setMonth(month.getMonth() + step); render(); };
    document.getElementById('prevMonth').addEventListener('click', () => move(-1));
    document.getElementById('nextMonth').addEventListener('click', () => move(1));
    document.getElementById('thisMonth').addEventListener('click', () => { month = firstOfThisMonth(); render(); });
    render();
})();
</script>
@endpush
