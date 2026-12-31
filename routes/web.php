<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\NurseClinicRecordController;
/*
|--------------------------------------------------------------------------
| Authentication Controllers
|--------------------------------------------------------------------------
*/

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ClinicTurnController;
use App\Http\Controllers\DayOffController;
use App\Http\Controllers\ExcuseLetterController;
use App\Http\Controllers\GoogleController;
use App\Http\Controllers\LibraryController;
use App\Http\Controllers\MazeController;
use App\Http\Controllers\MedicineRoomController;
use App\Http\Controllers\PasswordController;
use App\Http\Controllers\PrivacyController;

/*
|--------------------------------------------------------------------------
| Student Controllers
|--------------------------------------------------------------------------
*/

use App\Http\Controllers\ChatbotController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\StudentController;
use App\Http\Controllers\StudentDashboardController;
use App\Http\Controllers\StudentDetailsController;

/*
|--------------------------------------------------------------------------
| Nurse Controllers
|--------------------------------------------------------------------------
*/

use App\Http\Controllers\NurseController;
use App\Http\Controllers\NurseReportController;
use App\Http\Controllers\NurseScheduleController;
use App\Http\Controllers\NurseStorageController;
use App\Http\Controllers\NurseWalkInController;

/*
|--------------------------------------------------------------------------
| Admin Controllers
|--------------------------------------------------------------------------
*/

use App\Http\Controllers\Admin\ArchiveController;
use App\Http\Controllers\Admin\BackupController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\RegistrationController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Admin\StudentController as AdminStudentController;
use App\Http\Controllers\Admin\NurseController as AdminNurseController;
use App\Http\Controllers\Admin\LibraryMedicineController;


/*
|--------------------------------------------------------------------------
| LOGIN / AUTHENTICATION
|--------------------------------------------------------------------------
*/

Route::get('/', function () {
    return redirect()->route('login');
});

Route::get('/login', [
    AuthController::class,
    'showLogin'
])->name('login');

Route::post('/login', [
    AuthController::class,
    'login'
]);

// The 3D storage room on the login page. A whole school can share one address, so the limit is high.
Route::get('/clinic/medicines', MedicineRoomController::class)
    ->middleware('throttle:240,1')->name('clinic.medicines');

// The horror game behind the door of the school. Guests see its login, and only accounts get the game.
Route::get('/maze', [MazeController::class, 'show'])->name('maze');
Route::view('/campus', 'campus')->middleware('auth')->name('campus'); // the walk to that door, from the dashboard
Route::middleware('auth')->group(function () {
    Route::get('/maze/verify', [MazeController::class, 'verify'])->name('maze.verify');
    Route::get('/maze/play', [MazeController::class, 'game'])->name('maze.game');
    Route::get('/maze/house', [MazeController::class, 'pack'])->name('maze.pack');
});

// Educational Horror Mode: a ghost asks about the medicines in the books. Its menu entry is in the maze.
Route::get('/maze/library', [LibraryController::class, 'show'])->name('library');
Route::middleware('auth')->group(function () {
    Route::get('/maze/library/play', [LibraryController::class, 'game'])->name('library.game');
    Route::get('/maze/library/medicines', [LibraryController::class, 'medicines'])->name('library.medicines');
    Route::post('/maze/library/runs', [LibraryController::class, 'finish'])
        ->middleware('throttle:60,1')->name('library.finish');
});

// Both games ask this every 20 seconds: is it the turn of this student in the real clinic?
Route::get('/clinic/turn', ClinicTurnController::class)
    ->middleware(['auth', 'throttle:30,1'])->name('clinic.turn');

Route::post('/logout', [
    AuthController::class,
    'logout'
])->middleware('auth')->name('logout');


/*
|--------------------------------------------------------------------------
| ADMIN
|--------------------------------------------------------------------------
|
| Admin responsibilities:
|
| - Dashboard
| - User Management
| - Registration (accounts for janitors and admin staff)
| - Students
| - Nurses
| - Archive (accounts of people who left)
| - Database backups (makes them, but cannot open them)
| - Game Medicines (Educational Horror Mode)
| - Reports
| - Activity Logs
| - Notifications
| - System Settings
| - Own Profile
|
| Admin does NOT handle:
|
| - Queue
| - Consultation
| - Consultation Form
| - Clinic Records (nurses only)
| - Medicine Inventory
| - Nurse Schedule
| - Individual appointment workflow
|
|--------------------------------------------------------------------------
*/

Route::middleware(['auth', 'role:admin', 'visits.close'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {

        /*
        |--------------------------------------------------------------------------
        | DASHBOARD
        |--------------------------------------------------------------------------
        */

        Route::get('/dashboard', [
            DashboardController::class,
            'index'
        ])->name('dashboard');


        /*
        |--------------------------------------------------------------------------
        | USER MANAGEMENT
        |--------------------------------------------------------------------------
        */

        Route::get('/users', [
            UserController::class,
            'index'
        ])->name('users.index');

        Route::get('/users/{user}', [
            UserController::class,
            'show'
        ])->name('users.show');


        /*
        |--------------------------------------------------------------------------
        | REGISTRATION
        |--------------------------------------------------------------------------
        */

        Route::get('/registration', [
            RegistrationController::class,
            'create'
        ])->name('registration.create');

        Route::post('/registration', [
            RegistrationController::class,
            'store'
        ])->name('registration.store');

        Route::post('/users/{user}/temporary-password', [
            RegistrationController::class,
            'resetPassword'
        ])->name('users.temporary-password');


        /*
        |--------------------------------------------------------------------------
        | STUDENTS
        |--------------------------------------------------------------------------
        */

        Route::get('/students', [
            AdminStudentController::class,
            'index'
        ])->name('students.index');

        Route::get('/students/{student}', [
            AdminStudentController::class,
            'show'
        ])->name('students.show');

        Route::put('/students/{student}/name', [
            AdminStudentController::class,
            'updateName'
        ])->name('students.name');


        /*
        |--------------------------------------------------------------------------
        | NURSES
        |--------------------------------------------------------------------------
        */

        Route::get('/nurses', [
            AdminNurseController::class,
            'index'
        ])->name('nurses.index');

        Route::get('/nurses/create', [
            AdminNurseController::class,
            'create'
        ])->name('nurses.create');

        Route::post('/nurses', [
            AdminNurseController::class,
            'store'
        ])->name('nurses.store');

        Route::get('/nurses/{nurse}', [
            AdminNurseController::class,
            'show'
        ])->name('nurses.show');


        /*
        |--------------------------------------------------------------------------
        | ARCHIVE (accounts of people who left)
        |--------------------------------------------------------------------------
        */

        Route::get('/archive', [
            ArchiveController::class,
            'index'
        ])->name('archive.index');

        Route::post('/users/{user}/archive', [
            ArchiveController::class,
            'store'
        ])->name('archive.store');

        Route::delete('/users/{user}/archive', [
            ArchiveController::class,
            'destroy'
        ])->name('archive.destroy');


        /*
        |--------------------------------------------------------------------------
        | DATABASE BACKUP
        |--------------------------------------------------------------------------
        */

        Route::post('/backup', BackupController::class)
            ->middleware('throttle:10,1')->name('backup.store');


        /*
        |--------------------------------------------------------------------------
        | GAME MEDICINES (Educational Horror Mode)
        |--------------------------------------------------------------------------
        */

        Route::resource('game-medicines', LibraryMedicineController::class)
            ->except('show')
            ->parameters(['game-medicines' => 'medicine'])
            ->names('library');

    });


/*
|--------------------------------------------------------------------------
| NURSE
|--------------------------------------------------------------------------
|
| Nurse is the main clinic operator.
|
| Nurse handles:
|
| - Dashboard
| - Queue
| - Walk-ins (people who came without booking)
| - Students
| - Appointments
| - Consultations
| - Clinic Records
| - Storage (medicines, supplies, equipment)
| - Nurse Schedule
| - Monthly report
| - Own Profile
| - Read their notifications (the bell)
|
|--------------------------------------------------------------------------
*/

Route::middleware(['auth', 'role:nurse', 'password.changed', 'visits.close'])->group(function () {

    /*
    |--------------------------------------------------------------------------
    | DASHBOARD
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/dashboard', [
        NurseController::class,
        'dashboard'
    ])->name('nurse.dashboard');


    /*
    |--------------------------------------------------------------------------
    | QUEUE
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/queue', [
        NurseController::class,
        'queue'
    ])->name('nurse.queue');


    /*
    |--------------------------------------------------------------------------
    | WALK-INS
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/walk-in', [
        NurseWalkInController::class,
        'create'
    ])->name('nurse.walk-in.create');

    Route::post('/nurse/walk-in', [
        NurseWalkInController::class,
        'store'
    ])->name('nurse.walk-in.store');

    // Only for people without an account
    Route::put('/nurse/students/{student}/details', [
        NurseWalkInController::class,
        'updatePerson'
    ])->name('nurse.walk-in.person');


    /*
    |--------------------------------------------------------------------------
    | STUDENTS
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/students', [
        StudentController::class,
        'index'
    ])->name('nurse.students');

    Route::get('/nurse/students/{student}', [
        StudentController::class,
        'show'
    ])->name('nurse.students.show');

    Route::put('/nurse/students/{student}/class', [
        StudentController::class,
        'updateClass'
    ])->name('nurse.students.class');

    Route::put('/nurse/students/{student}/health', [
        StudentController::class,
        'updateHealth'
    ])->name('nurse.students.health');


    /*
    |--------------------------------------------------------------------------
    | APPOINTMENTS
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/appointments', [
        NurseController::class,
        'appointments'
    ])->name('nurse.appointments');


    /*
    |--------------------------------------------------------------------------
    | CONSULTATIONS
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/consultations', [
        NurseController::class,
        'consultations'
    ])->name('nurse.consultations');


    /*
    |--------------------------------------------------------------------------
    | INDIVIDUAL CONSULTATION
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/consultation/{id}', [
        NurseController::class,
        'consultation'
    ])->name('nurse.consultation');

    // The notes, while the nurse types
    Route::post('/nurse/consultation/{id}/draft', [
        NurseController::class,
        'saveDraft'
    ])->name('nurse.consultation.draft');

    // An emergency came in
    Route::post('/nurse/consultation/{id}/hold', [
        NurseController::class,
        'holdConsultation'
    ])->name('nurse.consultation.hold');


    /*
    |--------------------------------------------------------------------------
    | COMPLETE CONSULTATION
    |--------------------------------------------------------------------------
    */

    Route::post('/nurse/consultation/{id}/complete', [
        NurseController::class,
        'completeConsultation'
    ])->name('nurse.consultation.complete');


    /*
    |--------------------------------------------------------------------------
    | APPROVE APPOINTMENT
    |--------------------------------------------------------------------------
    */

    Route::post('/nurse/appointments/{id}/approve', [
        NurseController::class,
        'approveAppointment'
    ])->name('nurse.appointment.approve');


    /*
    |--------------------------------------------------------------------------
    | RESCHEDULE APPOINTMENT
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/appointments/{id}/reschedule', [
        NurseController::class,
        'editSchedule'
    ])->name('nurse.appointment.reschedule');

    Route::post('/nurse/appointments/{id}/reschedule', [
        NurseController::class,
        'rescheduleAppointment'
    ])->name('nurse.appointment.reschedule.save');



    /*
    |--------------------------------------------------------------------------
    | CANCEL APPOINTMENT
    |--------------------------------------------------------------------------
    */

    Route::post('/nurse/appointments/{id}/cancel', [
        NurseController::class,
        'cancelAppointment'
    ])->name('nurse.appointment.cancel');


    /*
    |--------------------------------------------------------------------------
    | NO-SHOW
    |--------------------------------------------------------------------------
    */

    Route::post('/nurse/appointments/{id}/no-show', [
        NurseController::class,
        'markNoShow'
    ])->name('nurse.appointment.no-show');


    /*
    |--------------------------------------------------------------------------
    | EXCUSE LETTER
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/appointments/{appointment}/excuse-letter', [
        ExcuseLetterController::class,
        'show'
    ])->name('nurse.appointment.letter');

    Route::get('/nurse/letters', [
        ExcuseLetterController::class,
        'check'
    ])->name('nurse.letters');


    /*
    |--------------------------------------------------------------------------
    | CLINIC RECORDS
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/clinic-records', [
        NurseClinicRecordController::class,
        'index'
    ])->name('nurse.clinic.records');

    Route::get('/nurse/clinic-records/{id}', [
        NurseClinicRecordController::class,
        'show'
    ])->name('nurse.clinic.records.show');


    /*
    |--------------------------------------------------------------------------
    | STORAGE (medicines, supplies, equipment)
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/storage', [
        NurseStorageController::class,
        'index'
    ])->name('nurse.storage');

    Route::get('/nurse/storage/create', [
        NurseStorageController::class,
        'create'
    ])->name('nurse.storage.create');

    Route::post('/nurse/storage', [
        NurseStorageController::class,
        'store'
    ])->name('nurse.storage.store');

    Route::get('/nurse/storage/{item}', [
        NurseStorageController::class,
        'show'
    ])->name('nurse.storage.show');

    Route::get('/nurse/storage/{item}/edit', [
        NurseStorageController::class,
        'edit'
    ])->name('nurse.storage.edit');

    Route::put('/nurse/storage/{item}', [
        NurseStorageController::class,
        'update'
    ])->name('nurse.storage.update');

    Route::post('/nurse/storage/{item}/stock', [
        NurseStorageController::class,
        'updateStock'
    ])->name('nurse.storage.stock');

    Route::delete('/nurse/storage/{item}', [
        NurseStorageController::class,
        'destroy'
    ])->name('nurse.storage.destroy');


    /*
    |--------------------------------------------------------------------------
    | MONTHLY REPORT
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/report', NurseReportController::class)->name('nurse.report');


    /*
    |--------------------------------------------------------------------------
    | NURSE PROFILE
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/profile', [
        NurseController::class,
        'profile'
    ])->name('nurse.profile');

    Route::put('/nurse/profile', [
        NurseController::class,
        'updateProfile'
    ])->name('nurse.profile.update');

    Route::delete('/nurse/profile/photo', [
        NurseController::class,
        'removeProfilePhoto'
    ])->name('nurse.profile.photo.remove');


    /*
    |--------------------------------------------------------------------------
    | NURSE SCHEDULE
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/schedule', [
        NurseScheduleController::class,
        'nurseSchedule'
    ])->name('nurse.schedule');

    Route::post('/nurse/schedule', [
        NurseScheduleController::class,
        'saveSchedule'
    ])->name('nurse.schedule.save');

    Route::post('/nurse/schedule/weekly', [
        NurseScheduleController::class,
        'saveWeekly'
    ])->name('nurse.schedule.weekly');

    // Holidays and other days on which the clinic is closed for everybody
    Route::post('/nurse/days-off', [DayOffController::class, 'store'])->name('nurse.days-off.store');
    Route::post('/nurse/days-off/holidays', [DayOffController::class, 'holidays'])->name('nurse.days-off.holidays');
    Route::delete('/nurse/days-off/{dayOff}', [DayOffController::class, 'destroy'])->name('nurse.days-off.destroy');


    /*
    |--------------------------------------------------------------------------
    | NOTIFICATION BELL
    |--------------------------------------------------------------------------
    */

    Route::get('/nurse/notifications', [
        NotificationController::class,
        'index'
    ])->name('nurse.notifications');

    Route::post('/nurse/notifications/read', [
        NotificationController::class,
        'read'
    ])->name('nurse.notifications.read');

});


/*
|--------------------------------------------------------------------------
| CHANGE PASSWORD (staff, nurses and admins)
|--------------------------------------------------------------------------
*/

Route::middleware(['auth', 'role:staff,nurse,admin'])->group(function () {

    Route::get('/password', [
        PasswordController::class,
        'edit'
    ])->name('password.edit');

    Route::put('/password', [
        PasswordController::class,
        'update'
    ])->middleware('throttle:10,1')->name('password.update');

});


/*
|--------------------------------------------------------------------------
| STUDENT DETAILS (new students, after their first Google login)
|--------------------------------------------------------------------------
*/

Route::middleware(['auth', 'role:user'])->group(function () {

    Route::get('/student/details', [
        StudentDetailsController::class,
        'create'
    ])->name('student.details.create');

    Route::post('/student/details', [
        StudentDetailsController::class,
        'store'
    ])->middleware('throttle:10,1')->name('student.details.store');

});


/*
|--------------------------------------------------------------------------
| PRIVACY NOTICE
|--------------------------------------------------------------------------
*/

Route::get('/privacy', [PrivacyController::class, 'show'])->name('privacy');

Route::middleware(['auth', 'role:user,staff', 'password.changed', 'student.details'])->group(function () {

    Route::get('/privacy/agree', [PrivacyController::class, 'ask'])->name('privacy.ask');
    Route::post('/privacy/agree', [PrivacyController::class, 'agree'])->name('privacy.agree');

});


/*
|--------------------------------------------------------------------------
| STUDENT AND STAFF
|--------------------------------------------------------------------------
|
| Janitors and admin staff (role "staff") use the same pages as students.
|
| Student can:
|
| - Dashboard
| - Book Appointment
| - View My Appointments
| - Cancel Appointment
| - Medical History
| - My Profile
| - View Nurse Schedule
| - Ask the chatbot
| - Read their notifications (the bell)
|
| Student does NOT manage:
|
| - Queue
| - Consultation
| - Clinic Records
| - Medicine
|
|--------------------------------------------------------------------------
*/

Route::middleware(['auth', 'role:user,staff', 'password.changed', 'student.details', 'privacy.agreed', 'visits.close'])->group(function () {

    /*
    |--------------------------------------------------------------------------
    | DASHBOARD
    |--------------------------------------------------------------------------
    */

    Route::get('/student/dashboard', [
        StudentDashboardController::class,
        'dashboard'
    ])->name('user.dashboard');


    /*
    |--------------------------------------------------------------------------
    | BOOK APPOINTMENT
    |--------------------------------------------------------------------------
    */

    Route::get('/student/appointments/book', [
        StudentDashboardController::class,
        'createAppointment'
    ])->name('student.appointments.create');


    /*
    |--------------------------------------------------------------------------
    | STORE APPOINTMENT
    |--------------------------------------------------------------------------
    */

    Route::post('/student/appointments', [
        StudentDashboardController::class,
        'storeAppointment'
    ])->name('student.appointments.store');


    /*
    |--------------------------------------------------------------------------
    | MY APPOINTMENTS
    |--------------------------------------------------------------------------
    */

    Route::get('/student/appointments', [
        StudentDashboardController::class,
        'appointments'
    ])->name('student.appointments');


    /*
    |--------------------------------------------------------------------------
    | CANCEL APPOINTMENT
    |--------------------------------------------------------------------------
    */

    Route::patch('/student/appointments/{appointment}/cancel', [
        StudentDashboardController::class,
        'cancelAppointment'
    ])->name('student.appointments.cancel');


    /*
    |--------------------------------------------------------------------------
    | EXCUSE LETTER
    |--------------------------------------------------------------------------
    */

    Route::get('/student/appointments/{appointment}/excuse-letter', [
        ExcuseLetterController::class,
        'show'
    ])->name('student.appointments.letter');


    /*
    |--------------------------------------------------------------------------
    | MEDICAL HISTORY
    |--------------------------------------------------------------------------
    */

    Route::get('/student/history', [
        StudentDashboardController::class,
        'history'
    ])->name('student.history');


    /*
    |--------------------------------------------------------------------------
    | PROFILE
    |--------------------------------------------------------------------------
    */

    Route::get('/student/profile', [
        StudentDashboardController::class,
        'profile'
    ])->name('student.profile');

    Route::put('/student/profile', [
        StudentDashboardController::class,
        'updateProfile'
    ])->name('student.profile.update');


    /*
    |--------------------------------------------------------------------------
    | NURSE SCHEDULE
    |--------------------------------------------------------------------------
    */

    Route::get('/student/nurse-schedule', [
        NurseScheduleController::class,
        'studentSchedule'
    ])->name('student.nurse.schedule');


    /*
    |--------------------------------------------------------------------------
    | CHATBOT
    |--------------------------------------------------------------------------
    */

    Route::post('/student/chatbot', ChatbotController::class)
        ->middleware('throttle:30,1')
        ->name('student.chatbot');


    /*
    |--------------------------------------------------------------------------
    | NOTIFICATION BELL
    |--------------------------------------------------------------------------
    */

    Route::get('/student/notifications', [
        NotificationController::class,
        'index'
    ])->name('student.notifications');

    Route::post('/student/notifications/read', [
        NotificationController::class,
        'read'
    ])->name('student.notifications.read');

});


/*
|--------------------------------------------------------------------------
| GOOGLE AUTHENTICATION
|--------------------------------------------------------------------------
*/

Route::get('/auth/google', [
    GoogleController::class,
    'redirect'
])->name('google.redirect');

Route::get('/auth/google/callback', [
    GoogleController::class,
    'callback'
])->name('google.callback');


/*
|--------------------------------------------------------------------------
| DESIGN EXAMPLE (local only)
|--------------------------------------------------------------------------
*/

if (app()->environment('local', 'testing')) {
    Route::view('/design-system', 'design-system')->name('design-system');
}
