@php
    // route, label, icon, pattern that marks the link as active.
    // Links to routes that do not exist yet are skipped.
    // Staff have no menu of their own: they use the one of students.
    $menus = [
        'user' => [
            ['user.dashboard', 'Dashboard', 'home', 'user.dashboard'],
            ['student.appointments.create', 'Book Appointment', 'plus', 'student.appointments.create'],
            ['student.appointments', 'My Appointments', 'calendar', 'student.appointments'],
            ['student.history', 'Medical History', 'record', 'student.history'],
            ['student.nurse.schedule', 'Nurse Schedule', 'clock', 'student.nurse.schedule'],
            ['student.profile', 'My Profile', 'user', 'student.profile'],
        ],
        'nurse' => [
            ['nurse.dashboard', 'Dashboard', 'home', 'nurse.dashboard'],
            ['nurse.queue', 'Queue', 'ticket', 'nurse.queue'],
            ['nurse.walk-in.create', 'New Walk-in', 'walk', 'nurse.walk-in.*'],
            ['nurse.appointments', 'Appointments', 'calendar', 'nurse.appointment*'],
            ['nurse.consultations', 'Consultations', 'stethoscope', 'nurse.consultation*'],
            ['nurse.clinic.records', 'Clinic Records', 'record', 'nurse.clinic.records*'],
            ['nurse.letters', 'Check a Letter', 'paper', 'nurse.letters'],
            ['nurse.storage', 'Storage', 'pill', 'nurse.storage*'],
            ['nurse.report', 'Monthly Report', 'chart', 'nurse.report'],
            ['nurse.students', 'Students and Staff', 'users', 'nurse.students*'],
            ['nurse.schedule', 'My Schedule', 'clock', 'nurse.schedule'],
            ['nurse.profile', 'My Profile', 'user', 'nurse.profile'],
        ],
        'admin' => [
            ['admin.dashboard', 'Dashboard', 'home', 'admin.dashboard'],
            ['admin.users.index', 'Users', 'users', 'admin.users.*'],
            ['admin.registration.create', 'Registration', 'plus', 'admin.registration.*'],
            ['admin.students.index', 'Students', 'student', 'admin.students.*'],
            ['admin.nurses.index', 'Nurses', 'stethoscope', 'admin.nurses.*'],
            ['admin.archive.index', 'Archive', 'archive', 'admin.archive.*'],
            ['admin.library.index', 'Game Medicines', 'book', 'admin.library.*'],
            ['admin.reports.index', 'Reports', 'chart', 'admin.reports.*'],
            ['admin.activity-logs.index', 'Activity Logs', 'clock', 'admin.activity-logs.*'],
            ['admin.notifications.index', 'Notifications', 'alert', 'admin.notifications.*'],
            ['admin.settings.index', 'System Settings', 'settings', 'admin.settings.*'],
            ['admin.profile', 'My Profile', 'user', 'admin.profile*'],
            ['password.edit', 'Change Password', 'lock', 'password.edit'],
        ],
    ];
@endphp

<aside class="sidebar" id="sidebar">
    <x-brand />

    <nav class="nav" aria-label="Main">
        @foreach($menus[$role] ?? $menus['user'] as [$route, $label, $icon, $pattern])
            @continue(! Route::has($route))
            <a href="{{ route($route) }}" @class(['nav-link', 'active' => request()->routeIs($pattern)]) @if(request()->routeIs($pattern)) aria-current="page" @endif>
                <x-icon :name="$icon" /> {{ $label }}
            </a>
        @endforeach
    </nav>

    <form method="POST" action="{{ route('logout') }}" class="sidebar-foot">
        @csrf
        <button type="submit" class="nav-link"><x-icon name="logout" /> Log out</button>
    </form>
</aside>
