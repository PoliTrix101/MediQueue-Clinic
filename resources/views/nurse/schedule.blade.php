@extends('layouts.app')

@section('title', 'My Schedule')
@section('subtitle', 'Pick a date to tell students if you are in or out')

@section('content')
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
        <div class="legend">
            <x-availability value="in" />
            <x-availability value="out" />
        </div>
    </div>
</section>

<dialog class="dialog" id="scheduleDialog" aria-labelledby="scheduleTitle">
    <h2 id="scheduleTitle"></h2>
    <form method="POST" action="{{ route('nurse.schedule.save') }}">
        @csrf
        <input type="hidden" name="schedule_date" id="scheduleDate">
        <fieldset class="field">
            <legend>Will you be at the clinic?</legend>
            <div class="choices">
                <label class="choice"><input type="radio" name="status" value="in" checked><strong>In</strong><small>Available</small></label>
                <label class="choice"><input type="radio" name="status" value="out"><strong>Out</strong><small>Unavailable</small></label>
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
    const saved = Object.fromEntries(@json($schedules).map((item) => [String(item.schedule_date).slice(0, 10), item.status]));
    const calendar = document.getElementById('calendar');
    const dialog = document.getElementById('scheduleDialog');
    const pad = (number) => String(number).padStart(2, '0');
    const key = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const longDate = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    // Always day 1, so moving between months never skips a short one.
    const firstOfThisMonth = () => { const date = new Date(); date.setDate(1); return date; };
    let month = firstOfThisMonth();

    function openDay(date) {
        document.getElementById('scheduleTitle').textContent = longDate.format(date);
        document.getElementById('scheduleDate').value = key(date);
        dialog.querySelector(`[value="${saved[key(date)] === 'out' ? 'out' : 'in'}"]`).checked = true;
        dialog.showModal();
    }

    function render() {
        document.getElementById('monthYear').textContent = month.toLocaleDateString('en', { month: 'long', year: 'numeric' });
        calendar.replaceChildren();

        const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
        for (let day = 1; day <= days; day++) {
            const date = new Date(month.getFullYear(), month.getMonth(), day);
            const status = saved[key(date)];

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'day';
            button.setAttribute('aria-label', longDate.format(date) + (status ? `, ${status}` : ', not set'));
            if (day === 1) button.style.gridColumnStart = date.getDay() + 1;
            if (key(date) === key(new Date())) button.classList.add('today');

            const number = document.createElement('time');
            number.textContent = day;
            button.append(number);

            if (status) {
                const badge = document.createElement('span');
                badge.className = `badge ${status === 'in' ? 'badge-ok' : 'badge-bad'}`;
                badge.textContent = status === 'in' ? 'In' : 'Out';
                button.append(badge);
            }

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
