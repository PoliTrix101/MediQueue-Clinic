<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\MySqlConnection;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const STATUSES = ['pending', 'approved', 'in_consultation', 'cancelled', 'completed'];

    public function up(): void
    {
        $this->rebuildSafely(function () {
            Schema::table('appointments', function (Blueprint $table) {
                $table->enum('status', [...self::STATUSES, 'no_show'])->default('pending')->change();
            });

            // Each column is checked, so that this can be run again after it was interrupted.
            // cancel_reason is the nurse's message to the student.
            if (! Schema::hasColumn('appointments', 'cancel_reason')) {
                Schema::table('appointments', fn (Blueprint $table) => $table->string('cancel_reason')->nullable());
            }

            // The student or the nurse who cancelled it.
            if (! Schema::hasColumn('appointments', 'cancelled_by')) {
                Schema::table('appointments', fn (Blueprint $table) => $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete());
            }
        });
    }

    public function down(): void
    {
        DB::table('appointments')->where('status', 'no_show')->update(['status' => 'cancelled']);

        $this->rebuildSafely(function () {
            Schema::table('appointments', function (Blueprint $table) {
                $table->dropConstrainedForeignId('cancelled_by');
                $table->dropColumn('cancel_reason');
            });

            Schema::table('appointments', function (Blueprint $table) {
                $table->enum('status', self::STATUSES)->default('pending')->change();
            });
        });
    }

    // The MariaDB 10.4 of XAMPP once crashed while it changed this table in place.
    // Copying the table to a new one avoids that, and is quick for a table this small.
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
