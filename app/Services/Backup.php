<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;
use ZipArchive;

/**
 * Copies of the whole database and the profile photos, each in one zip file. See docs/backups.md.
 */
class Backup
{
    // Only who is logged in right now. The tables are in the backup, but empty.
    private const EMPTY_TABLES = ['sessions', 'cache', 'cache_locks', 'password_reset_tokens'];

    // mysqldump writes this at the very end, so a dump without it was cut off.
    private const LAST_LINE = '-- Dump completed';

    private const PROBLEM = 'backup.problem';

    /** The tests use a database that only exists in memory, and there is nothing to keep of that. */
    public function isOn(): bool
    {
        return in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true) && config('backup.every_hours') > 0;
    }

    public function isDue(): bool
    {
        $last = $this->all()->first();

        return ! $last || $last['made_at']->lte(now()->subHours(config('backup.every_hours')));
    }

    /** What went wrong the last time, or null when that went well. */
    public function problem(): ?string
    {
        return Cache::get(self::PROBLEM);
    }

    /** The backups on this computer, the newest first: name, path, made_at. */
    public function all(?string $folder = null): Collection
    {
        $folder ??= config('backup.folder');
        $pattern = '/^' . preg_quote($this->prefix(), '/') . '(\d{4}-\d\d-\d\d-\d{6})\.zip$/D';

        return collect(is_dir($folder) ? scandir($folder) : [])
            ->filter(fn ($name) => preg_match($pattern, $name))
            ->sortDesc()
            ->map(fn ($name) => [
                'name' => $name,
                'path' => $folder . DIRECTORY_SEPARATOR . $name,
                'made_at' => Carbon::createFromFormat('Y-m-d-His', Str::between($name, $this->prefix(), '.zip')),
            ])
            ->values();
    }

    /** Makes a backup now and gives its path. What goes wrong is also kept for the admin's dashboard. */
    public function make(bool $removeOld = true): string
    {
        try {
            $path = $this->write(config('backup.folder'), $sql = $this->dump());
            if ($removeOld) {
                $this->removeOld(config('backup.folder'));
            }
        } catch (Throwable $e) {
            Cache::forever(self::PROBLEM, 'The backup was not made. ' . $e->getMessage());

            throw $e;
        }

        try {
            $this->copyOutside($sql, $removeOld);
            Cache::forget(self::PROBLEM);
        } catch (Throwable $e) {
            report($e);
            Cache::forever(self::PROBLEM, 'The backup is on this computer, but the second copy was not made. ' . $e->getMessage());
        }

        return $path;
    }

    public function isLocked(string $path): bool
    {
        $zip = $this->open($path, null);
        $file = $zip->statName('database.sql');
        $zip->close();

        return $file && $file['encryption_method'] !== ZipArchive::EM_NONE;
    }

    /** The database in a backup, as SQL. */
    public function read(string $path, ?string $password = null): string
    {
        $zip = $this->open($path, $password);
        $sql = $zip->getFromName('database.sql');
        $wrongPassword = $sql === false && in_array($zip->status, [ZipArchive::ER_NOPASSWD, ZipArchive::ER_WRONGPASSWD], true);
        $zip->close();

        if ($wrongPassword) {
            throw new RuntimeException('This backup is locked, and the password is not correct.');
        }

        if ($sql === false || ! $this->isWhole($sql)) {
            throw new RuntimeException('This backup is damaged. Choose another one.');
        }

        return $sql;
    }

    /** Puts SQL from a backup into a database, which must be empty. */
    public function load(string $sql, string $database): void
    {
        $this->run('mysql', ['--default-character-set=utf8mb4', $database], $sql);
    }

    public function restorePhotos(string $path, ?string $password = null): int
    {
        $zip = $this->open($path, $password);
        $restored = 0;

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);

            // Never outside the photo folder, whatever the file says.
            if (! str_starts_with($name, 'photos/') || str_ends_with($name, '/') || str_contains($name, '..') || str_contains($name, '\\') || str_contains($name, ':')) {
                continue;
            }

            $target = storage_path('app/public/' . Str::after($name, 'photos/'));
            File::ensureDirectoryExists(dirname($target));
            File::put($target, $zip->getFromIndex($i));
            $restored++;
        }

        $zip->close();

        return $restored;
    }

    private function prefix(): string
    {
        return Str::slug(DB::connection()->getDatabaseName()) . '-';
    }

    private function isWhole(string $sql): bool
    {
        return str_contains(substr($sql, -300), self::LAST_LINE);
    }

    private function dump(): string
    {
        $database = DB::connection()->getDatabaseName();
        $empty = array_values(array_filter(self::EMPTY_TABLES, fn ($table) => Schema::hasTable($table)));
        // One moment of the whole database, while people go on working in it.
        $options = ['--single-transaction', '--no-tablespaces', '--hex-blob', '--default-character-set=utf8mb4'];

        $sql = $this->run('mysqldump', [
            ...$options, ...array_map(fn ($table) => "--ignore-table={$database}.{$table}", $empty), $database,
        ]);

        if ($empty) {
            $sql = $this->run('mysqldump', [...$options, '--no-data', $database, ...$empty]) . "\n" . $sql;
        }

        if (! $this->isWhole($sql)) {
            throw new RuntimeException('The database was only copied in part.');
        }

        return $sql;
    }

    private function run(string $program, array $arguments, ?string $input = null): string
    {
        $folder = config('backup.programs');
        $connection = DB::connection();
        // The password is not in the command, because other programs can see a command.
        $environment = ['MYSQL_PWD' => (string) $connection->getConfig('password')];
        // A page does not pass this on by itself, and without it no program on Windows can connect to MySQL.
        if (PHP_OS_FAMILY === 'Windows') {
            $environment['SystemRoot'] = getenv('SystemRoot') ?: 'C:\\Windows';
        }

        $result = Process::timeout(120)->env($environment)->input($input)->run([
            ($folder ? "{$folder}/" : '') . $program,
            '--host=' . $connection->getConfig('host'), '--port=' . $connection->getConfig('port'), '--user=' . $connection->getConfig('username'),
            ...$arguments,
        ]);

        if ($result->failed()) {
            throw new RuntimeException("{$program} stopped: " . Str::limit(trim($result->errorOutput()), 300));
        }

        return $result->output();
    }

    // The file gets its real name at the very end, so half a file is never taken for a backup.
    private function write(string $folder, string $sql, ?string $password = null): string
    {
        $this->prepare($folder);
        $path = $folder . DIRECTORY_SEPARATOR . $this->prefix() . now()->format('Y-m-d-His') . '.zip';
        $part = "{$path}.part";

        $zip = new ZipArchive;
        if ($zip->open($part, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException("Nothing can be saved in {$folder}.");
        }

        $zip->addFromString('database.sql', $sql);
        foreach (is_dir($photos = storage_path('app/public')) ? File::allFiles($photos) : [] as $photo) {
            $zip->addFile($photo->getPathname(), 'photos/' . str_replace('\\', '/', $photo->getRelativePathname()));
        }
        if ($password) {
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $zip->setEncryptionIndex($i, ZipArchive::EM_AES_256, $password);
            }
        }

        // Read it back: a full disk or a pulled out USB drive shows only here.
        if (! $zip->close() || $this->read($part, $password) !== $sql || ! rename($part, $path)) {
            File::delete($part);

            throw new RuntimeException("The file in {$folder} was not saved well.");
        }

        return $path;
    }

    private function copyOutside(string $sql, bool $removeOld): void
    {
        if (! $folder = config('backup.copy_to')) {
            return;
        }

        if (blank(config('backup.password'))) {
            throw new RuntimeException('Set BACKUP_PASSWORD in the .env file first. Medical records may not leave this computer without a lock.');
        }

        // Not made here: when the USB drive is not there, its folder must not appear somewhere else.
        if (! is_dir($folder)) {
            throw new RuntimeException("The folder {$folder} is not there. If it is on a USB drive, plug it in.");
        }

        $this->write($folder, $sql, config('backup.password'));
        if ($removeOld) {
            $this->removeOld($folder);
        }
    }

    private function prepare(string $folder): void
    {
        if (! is_dir($folder)) {
            File::makeDirectory($folder, 0700, true);
        }

        // For when the project is inside the web folder of XAMPP: nobody may download a backup.
        if (! file_exists("{$folder}/.htaccess")) {
            File::put("{$folder}/.htaccess", "Require all denied\n");
        }
    }

    // Keeps everything of one week, then one a day for a month and one a month for a year.
    private function removeOld(string $folder): void
    {
        $days = $months = [];

        foreach ($this->all($folder) as ['path' => $path, 'made_at' => $date]) {
            $day = $date->format('Y-m-d');
            $month = $date->format('Y-m');
            $keep = $date->gt(now()->subWeek())
                || (! isset($days[$day]) && $date->gt(now()->subMonth()))
                || (! isset($months[$month]) && $date->gt(now()->subYear()));
            $days[$day] = $months[$month] = true;

            if (! $keep) {
                File::delete($path);
            }
        }
    }

    private function open(string $path, ?string $password): ZipArchive
    {
        $zip = new ZipArchive;

        if ($zip->open($path, ZipArchive::RDONLY) !== true) {
            throw new RuntimeException('This file cannot be opened as a backup.');
        }

        if ($password) {
            $zip->setPassword($password);
        }

        return $zip;
    }
}
