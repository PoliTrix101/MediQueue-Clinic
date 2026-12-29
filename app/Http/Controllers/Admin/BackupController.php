<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Backup;
use Throwable;

class BackupController extends Controller
{
    /** Makes a backup now. What went wrong shows on the dashboard, see Backup::problem. */
    public function __invoke(Backup $backup)
    {
        abort_unless($backup->isOn(), 404);

        try {
            $backup->make();
        } catch (Throwable $e) {
            report($e);

            return redirect()->route('admin.dashboard');
        }

        return redirect()->route('admin.dashboard')->with('success', 'The backup was made.');
    }
}
