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
            // Somebody who walks in may not have an account yet. It is filled in when they get one.
            Schema::table('students', fn (Blueprint $table) => $table->unsignedBigInteger('user_id')->nullable()->change());

            // Each column is checked, so that this can be run again after it was interrupted.
            if (! Schema::hasColumn('appointments', 'walk_in')) {
                Schema::table('appointments', fn (Blueprint $table) => $table->boolean('walk_in')->default(false));
            }

            // Illness or injury, as the nurse picked it at the door. Only walk-ins have it.
            if (! Schema::hasColumn('appointments', 'visit_type')) {
                Schema::table('appointments', fn (Blueprint $table) => $table->string('visit_type', 20)->nullable());
            }
        });
    }

    public function down(): void
    {
        $this->rebuildSafely(function () {
            if (Schema::hasColumn('appointments', 'walk_in')) {
                Schema::table('appointments', fn (Blueprint $table) => $table->dropColumn(['walk_in', 'visit_type']));
            }

            // People without an account have medical records, so they are kept, and the column then stays as it is.
            if (DB::table('students')->whereNull('user_id')->doesntExist()) {
                // MariaDB refuses this change while the foreign key is there.
                Schema::table('students', fn (Blueprint $table) => $table->dropForeign(['user_id']));
                Schema::table('students', function (Blueprint $table) {
                    $table->unsignedBigInteger('user_id')->nullable(false)->change();
                    $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
                });
            }
        });
    }

    // The MariaDB 10.4 of XAMPP once crashed while it changed a table in place.
    // Copying the table to a new one avoids that, and is quick for tables this small.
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
