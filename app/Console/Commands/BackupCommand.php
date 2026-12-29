<?php

namespace App\Console\Commands;

use App\Services\Backup;
use Illuminate\Console\Command;
use Throwable;

class BackupCommand extends Command
{
    protected $signature = 'clinic:backup';

    protected $description = 'Make a backup of the database and the profile photos now';

    public function handle(Backup $backup): int
    {
        try {
            $this->info('Saved: ' . $backup->make());
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        if ($problem = $backup->problem()) {
            $this->warn($problem);
        }

        return self::SUCCESS;
    }
}
