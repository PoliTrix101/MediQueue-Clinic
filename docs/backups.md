# Database backups

MediQueue makes a backup by itself while people use it, at most once every 4 hours.
Each backup is one zip file with the whole database and the profile photos.

- **Where:** in the folder `MediQueue-Backups`, next to the project folder.
- **How long:** everything of the last week, one a day for a month, and one a month for a year.
- **Who can see it:** a backup has the medical records in it. Keep the folder private, and never send a backup without a lock.
- **Is it working?** The admin's dashboard shows the last backup, and a red message when something went wrong.

Not in a backup: the code (that is on GitHub) and the `.env` file (it has passwords, so keep your own copy in a safe place).

## Make a backup now

Click **Back up now** on the admin's dashboard, or run:

```
php artisan clinic:backup
```

## Keep a second copy outside the computer

A backup on the same laptop does not help when that laptop breaks or is stolen.
Add these two lines to `.env`, with a USB drive or a cloud folder:

```
BACKUP_COPY_TO="E:/MediQueue-Backups"
BACKUP_PASSWORD="a long password"
```

- Make the folder first. MediQueue does not make it, so that a USB drive that is not plugged in is noticed.
- The copy is locked with the password. Windows cannot open it by itself, but MediQueue and 7-Zip can.
- **Write the password on paper and keep it away from the laptop.** Without it, nobody can open the copies.

## Put a backup back

Start MySQL first. This shows the backups and asks before it changes anything. It also saves what you have now:

```
php artisan clinic:restore
```

To use a file from somewhere else:

```
php artisan clinic:restore "E:/MediQueue-Backups/mediqueue-2026-12-30-080000.zip"
```

To check that a backup works without changing the real database, put it in a new one. You can delete that one in phpMyAdmin later:

```
php artisan clinic:restore --try=mediqueue_check
```

## On a new computer

1. Install XAMPP, Composer and Git, and get the project from GitHub.
2. Run `composer install`, and put your own copy of `.env` in the project folder.
3. Make an empty database with the name in `.env` (`mediqueue`).
4. Run `php artisan clinic:restore "path to the zip file"`.
5. Run `php artisan storage:link`, so that the photos show.
