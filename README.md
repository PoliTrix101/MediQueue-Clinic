<p align="center"><img src="public/images/logo.svg" alt="" width="110"></p>

<h1 align="center">MediQueue</h1>

<p align="center">
  The clinic system for Lapu-Lapu City College (LLCC).<br>
  Students book a visit and see their place in the queue. The nurse keeps the records, the medicine and the reports in one place.
</p>

<p align="center"><img src="docs/screenshots/nurse-dashboard.png" alt="The nurse's dashboard with today's visits" width="820"></p>

## Who uses it

| Who | What they can do |
| --- | --- |
| **Students and staff** | Book a visit, follow the queue, and read their own medical history. Students can print an excuse letter. |
| **Nurses** | Approve visits, take walk-ins, write the consultation, manage the storage, and print the monthly report. |
| **Admins** | Create accounts for staff and nurses, correct names and IDs, archive people who left, and check the backups. |

## Main features

**Visits**
- Booking in 30-minute slots, only on days when a nurse is in
- A live queue that shows the number being served and who is next
- Walk-in visits, also for people without an account
- An Emergency button that puts the current visit on hold

**Nurse and records**
- Allergies and health conditions shown in red before any medicine is given
- Consultation notes that save by themselves
- Weekly days, holidays, and a warning when students cannot book
- A logbook of all visits, with every correction kept

**Medicine and reports**
- Medicine given in a visit is taken out of the storage count
- Warnings for low stock and expired items
- A monthly report without any names, ready to print

**Letters and messages**
- Excuse letters with a number, and a page where the nurse checks if a letter is real
- Notifications inside MediQueue, and an optional text message when a visit is moved
- A chatbot that answers in English, Tagalog and Bisaya

**While waiting**
- *The Nurse in the Maze*, a horror game that tells players when it is their turn
- *Educational Horror Mode*, where a ghost asks what each medicine is for

## Screenshots

All people and visits in these pictures are made up.

| | |
| --- | --- |
| ![Student dashboard](docs/screenshots/student-dashboard.png)<br>**Student:** next visit and queue number | ![Nurse schedule](docs/screenshots/nurse-schedule.png)<br>**Student:** days when the clinic is open |
| ![Consultation](docs/screenshots/consultation.png)<br>**Nurse:** consultation with an allergy warning | ![Letter check](docs/screenshots/letter-check.png)<br>**Nurse:** checking an excuse letter |
| ![Monthly report](docs/screenshots/monthly-report.png)<br>**Nurse:** monthly report | ![Admin dashboard](docs/screenshots/admin-dashboard.png)<br>**Admin:** visits per month |

It also works on phones:

<p>
  <img src="docs/screenshots/phone-dashboard.png" alt="Student dashboard on a phone" width="240">
  &nbsp;
  <img src="docs/screenshots/phone-appointments.png" alt="My Appointments on a phone" width="240">
</p>

<details>
<summary>The menu of Educational Horror Mode</summary>
<br>
<img src="docs/screenshots/game.png" alt="Menu of Educational Horror Mode" width="640">
</details>

## Privacy

- The reason for a visit and all health details are only for the nurse and the person who came.
- The admin sees accounts and totals, not who visited the clinic or why.
- An excuse letter never says why the student went to the clinic.
- Students and staff agree to a privacy notice before they use their pages.

## Install it on a computer

These steps are for Windows with [XAMPP](https://www.apachefriends.org). You also need [Composer](https://getcomposer.org) and [Git](https://git-scm.com). MediQueue needs PHP 8.2 or newer.

**1. Get the project**

```
git clone https://github.com/PoliTrix101/MediQueue-Clinic.git
cd MediQueue-Clinic
composer install
```

If Composer says that `zip` is missing, open `C:\xampp\php\php.ini`, remove the `;` in front of `extension=zip`, and try again.

**2. Make the settings file**

```
copy .env.example .env
php artisan key:generate
```

**3. Make the database**

Start **MySQL** in the XAMPP Control Panel. Open <http://localhost/phpmyadmin> (this also needs Apache) and make an empty database named `mediqueue`.

Then change these lines in `.env`. Remove the `#` in front of the `DB_` lines, and choose your own admin password:

```
APP_NAME=MediQueue
APP_URL=http://127.0.0.1:8000
ADMIN_PASSWORD="choose a password"

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=mediqueue
DB_USERNAME=root
DB_PASSWORD=
```

**4. Fill the database**

```
php artisan migrate
php artisan db:seed --class=AdminSeeder
php artisan db:seed --class=StorageSeeder
php artisan db:seed --class=LibraryMedicineSeeder
php artisan storage:link
```

This makes the tables, the admin account, a starting list of medicines and supplies, and the medicines in the game.

**5. Start it**

```
php artisan serve
```

Open <http://127.0.0.1:8000> and log in as `admin@llcc.edu.ph` with the password from step 3.

### First things to do

1. **Admin:** go to **Nurses** and create a nurse account. The temporary password is shown only once.
2. **Nurse:** go to **My Schedule** and save the weekly days. Nobody can book before that.
3. **Nurse:** go to **Storage** and enter the real counts. Every item starts at 0.

### After getting a new version

```
git pull
composer install
php artisan migrate
```

## Optional settings

These are all in `.env`. The notes in [.env.example](.env.example) explain each one.

| Setting | What it is for |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Login with a school Google account. **Students need this**, because their account is made the first time they log in with Google. |
| `CLINIC_DEAN_NAME` | The Dean's name on excuse letters. Without it, there is a line to write on. |
| `SMS_DRIVER` | Text messages from an Android phone. The default only writes them to a log file. |
| `CHATBOT_AI` | Lets the chatbot ask an AI when it has no prepared answer. It is off by default. |
| `BACKUP_COPY_TO`, `BACKUP_PASSWORD` | A second, locked copy of each backup, such as on a USB drive. |

## Backups

MediQueue backs up the database and the profile photos by itself while people use it, at most once every 4 hours. To put a backup back, run `php artisan clinic:restore`. The full guide is in [docs/backups.md](docs/backups.md).

## Before real use

- Set `APP_ENV=production` and `APP_DEBUG=false`, so that errors never show technical details.
- Give the database a password.
- Use a host with a secure address (`https`), because these are medical records.

## Tests

```
php artisan test
node --test "tests/js/*.test.mjs"
```

The tests use their own temporary database, so they never touch real records. The second line needs [Node.js](https://nodejs.org) 22 or newer.

## Made with

[Laravel 12](https://laravel.com), PHP, MySQL or MariaDB, and plain HTML, CSS and JavaScript.
