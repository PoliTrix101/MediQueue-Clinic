@extends('layouts.app')

@section('title', 'Nurse Schedule')
@section('subtitle', 'See when a nurse is at the clinic')

@section('content')
<div class="split">
    <section class="card">
        @if($days->isEmpty())
            <div class="card-head"><h2>Scheduled dates</h2></div>
            <x-empty icon="calendar" title="No schedule yet"><p>The clinic nurse has not posted a schedule.</p></x-empty>
        @else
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
                <div class="picker-legend">
                    <span class="is-in">Nurse in</span>
                    <span class="is-out">Nurse out or closed</span>
                    <span>No schedule</span>
                </div>
            </div>
            <div class="day-detail" aria-live="polite">
                <h3 id="dayTitle"></h3>
                <ul id="dayNurses"></ul>
            </div>
            <template id="badge-in"><x-availability value="in" /></template>
            <template id="badge-out"><x-availability value="out" /></template>
        @endif
    </section>

    <section class="card">
        <div class="card-head"><h2>Right now</h2></div>
        @if($nurses->isEmpty())
            <x-empty icon="stethoscope" title="No nurse listed yet" />
        @else
            <ul class="list">
                @foreach($nurses as $nurse)
                    <li>
                        <x-person :name="$nurse->name" :note="$nurse->nurse_position ?: 'School nurse'" :photo="$nurse->profile_photo" />
                        <x-availability :value="$nurse->nurse_status" />
                    </li>
                @endforeach
            </ul>
        @endif
    </section>
</div>
@endsection

@if($days->isNotEmpty())
@push('scripts')
<script>
(() => {
    // Like { '2026-03-11': { closed: null, nurses: [{ name: 'Ana Cruz', status: 'in' }] } }. On a day off, closed is its name.
    const schedule = @json($days);
    const today = @json(today()->toDateString());

    const calendar = document.getElementById('calendar');
    const previous = document.getElementById('prevMonth');
    const next = document.getElementById('nextMonth');
    const pad = (number) => String(number).padStart(2, '0');
    const parse = (key) => { const [year, month, day] = key.split('-').map(Number); return new Date(year, month - 1, day); };
    const longDate = (key) => parse(key).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    // Only the months from the first to the last scheduled date, and this month, can be opened.
    const months = [...Object.keys(schedule), today].map((key) => key.slice(0, 7)).sort();

    let selected = today;
    let month;

    // The day counts as "in" when at least one nurse is in.
    const statusOf = (key) => schedule[key] && (!schedule[key].closed && schedule[key].nurses.some((nurse) => nurse.status === 'in') ? 'in' : 'out');

    function select(key) {
        selected = key;
        calendar.querySelectorAll('.day').forEach((day) => day.setAttribute('aria-pressed', String(day.dataset.date === key)));
        document.getElementById('dayTitle').textContent = (key === today ? 'Today, ' : '') + longDate(key);

        const closed = schedule[key]?.closed;
        const nurses = (closed ? [] : schedule[key]?.nurses ?? []).map(({ name, status }) => {
            const item = document.createElement('li');
            item.append(name, document.getElementById(`badge-${status}`).content.cloneNode(true));
            return item;
        });
        if (!nurses.length) {
            const item = document.createElement('li');
            item.className = 'muted';
            item.textContent = closed ? `The clinic is closed: ${closed}.` : 'No nurse is scheduled for this day.';
            nurses.push(item);
        }
        document.getElementById('dayNurses').replaceChildren(...nurses);
    }

    function render() {
        const prefix = `${month.getFullYear()}-${pad(month.getMonth() + 1)}`;
        document.getElementById('monthYear').textContent = month.toLocaleDateString('en', { month: 'long', year: 'numeric' });
        previous.disabled = prefix <= months[0];
        next.disabled = prefix >= months.at(-1);
        calendar.replaceChildren();

        const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
        for (let number = 1; number <= count; number++) {
            const key = `${prefix}-${pad(number)}`;
            const status = statusOf(key);

            const day = document.createElement('button');
            day.type = 'button';
            day.className = 'day';
            day.dataset.date = key;
            const closed = schedule[key]?.closed;
            day.setAttribute('aria-label', `${longDate(key)}, ${closed ? `closed: ${closed}` : status ? `nurse ${status}` : 'no schedule'}`);
            day.setAttribute('aria-pressed', String(key === selected));
            if (number === 1) day.style.gridColumnStart = month.getDay() + 1;
            if (key === today) day.classList.add('today');
            if (key < today) day.classList.add('is-past');

            const time = document.createElement('time');
            time.textContent = number;
            day.append(time);

            if (status) {
                day.classList.add(`is-${status}`);
                const label = document.createElement('span');
                label.textContent = closed ? 'Closed' : status === 'in' ? 'In' : 'Out';
                day.append(label);
            }

            day.addEventListener('click', () => select(key));
            calendar.append(day);
        }
    }

    function showToday() {
        month = parse(today);
        month.setDate(1);
        render();
        select(today);
    }

    const move = (step) => { month.setMonth(month.getMonth() + step); render(); };
    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    document.getElementById('thisMonth').addEventListener('click', showToday);
    showToday();
})();
</script>
@endpush
@endif
