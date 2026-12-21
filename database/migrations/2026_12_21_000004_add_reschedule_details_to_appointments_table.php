<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            // The date and time before the last reschedule, and the nurse's message to the student.
            $table->dateTime('rescheduled_from')->nullable()->after('status');
            $table->string('reschedule_reason')->nullable()->after('rescheduled_from');
        });
    }

    public function down(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->dropColumn(['rescheduled_from', 'reschedule_reason']);
        });
    }
};
