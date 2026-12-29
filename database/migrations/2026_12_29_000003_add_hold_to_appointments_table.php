<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\MySqlConnection;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->rebuildSafely(function () {
            // Each column is checked, so that this can be run again after it was interrupted.
            if (! Schema::hasColumn('appointments', 'held_at')) {
                Schema::table('appointments', fn (Blueprint $table) => $table->dateTime('held_at')->nullable());
            }

            // What the nurse had typed when an emergency came in.
            if (! Schema::hasColumn('appointments', 'draft')) {
                Schema::table('appointments', fn (Blueprint $table) => $table->json('draft')->nullable());
            }
        });
    }

    public function down(): void
    {
        $this->rebuildSafely(fn () => Schema::table('appointments', fn (Blueprint $table) => $table->dropColumn(['held_at', 'draft'])));
    }

    // The MariaDB 10.4 of XAMPP once crashed while it changed a table in place, see 2026_12_29_000002_add_walk_ins.
    private function rebuildSafely(Closure $changes): void
    {
        $connection = DB::connection();
        $isMaria = $connection instanceof MySqlConnection && $connection->isMaria();

        if ($isMaria) {
            DB::statement("SET SESSION alter_algorithm = 'COPY'");
        }

        try {
            $changes();
        } finally {
            if ($isMaria) {
                DB::statement("SET SESSION alter_algorithm = 'DEFAULT'");
            }
        }
    }
};
