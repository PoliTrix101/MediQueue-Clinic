<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('clinic_records', 'appointment_id')) {
            return;
        }

        Schema::table('clinic_records', function (Blueprint $table) {
            // One record per appointment; older records may have none.
            $table->foreignId('appointment_id')
                ->nullable()
                ->unique()
                ->after('student_id')
                ->constrained('appointments')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('clinic_records', function (Blueprint $table) {
            $table->dropForeign(['appointment_id']);
            $table->dropUnique(['appointment_id']);
            $table->dropColumn('appointment_id');
        });
    }
};
