<?php

namespace App\Console\Commands;

use App\Services\Backup;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Throwable;

class RestoreCommand extends Command
{
    protected $signature = 'clinic:restore
        {file? : The backup, as a full path. Without it, you choose one from the list}
        {--try= : Put it in a new database with this name, and leave the real one alone}';

    protected $description = 'Put a backup back into the database';

    public function handle(Backup $backup): int
    {
        try {
            return $this->restore($backup);
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }
    }

    private function restore(Backup $backup): int
    {
        if (! $path = $this->argument('file') ?? $this->chooseFrom($backup)) {
            $this->error('There are no backups in ' . config('backup.folder') . '.');

            return self::FAILURE;
        }

        // Everything is read and checked before anything is changed.
        $password = $backup->isLocked($path)
            ? $this->secret('This backup is locked. Type its password, or press Enter to use the one in .env') ?: config('backup.password')
            : null;
        $sql = $backup->read($path, $password);

        if ($try = $this->option('try')) {
            return $this->tryOut($backup, $sql, $try);
        }

        $database = DB::connection()->getDatabaseName();
        $this->warn("This replaces everything in the database \"{$database}\" with the backup " . basename($path) . '.');
        $this->warn('What was written after that backup is gone from MediQueue.');

        if (! $this->confirm('Do you want to go on?')) {
            $this->line('Nothing was changed.');

            return self::SUCCESS;
        }

        // On a new computer there is nothing to save yet. Old backups stay, because $path may be one of them.
        $before = Schema::hasTable('users') ? $backup->make(removeOld: false) : null;
        if ($before) {
            $this->info("What you have now is saved in: {$before}");
        }

        try {
            Schema::dropAllTables();
            $backup->load($sql, $database);
            $photos = $backup->restorePhotos($path, $password);
            // The backup can be older than the newest version of MediQueue.
            $this->call('migrate', ['--force' => true]);
        } catch (Throwable $e) {
            $this->error('The restore stopped halfway, so do not use MediQueue yet. Run this command again.');
            if ($before) {
                $this->line("To go back to what you had: php artisan clinic:restore \"{$before}\"");
            }

            throw $e;
        }
        $this->info("The backup is restored, with {$photos} photos. Everybody has to log in again.");

        return self::SUCCESS;
    }

    private function chooseFrom(Backup $backup): ?string
    {
        $backups = $backup->all()->take(15);

        if ($backups->isEmpty()) {
            return null;
        }

        $labels = $backups->map(fn ($one) => $one['made_at']->format('l, F j, Y g:i:s A'));

        return $backups[$labels->search($this->choice('Which backup?', $labels->all(), 0))]['path'];
    }

    private function tryOut(Backup $backup, string $sql, string $database): int
    {
        if (! preg_match('/^[a-z][a-z0-9_]{0,60}$/D', $database)) {
            throw new RuntimeException('Use only small letters, numbers and _ for the name.');
        }

        // This fails when the database is there already, so nothing is ever overwritten.
        DB::statement("CREATE DATABASE `{$database}`");
        $backup->load($sql, $database);
        $this->info("The backup works. It is in the new database \"{$database}\", and the real one was not changed.");

        return self::SUCCESS;
    }
}
