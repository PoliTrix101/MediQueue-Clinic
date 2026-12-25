<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // The school's Patient Visit Form. Older records have none of this, so everything may be empty.
    public function up(): void
    {
        Schema::table('clinic_records', function (Blueprint $table) {
            $table->string('visit_type', 20)->nullable()->after('visit_date');
            $table->time('time_in')->nullable()->after('visit_type');
            $table->time('time_out')->nullable()->after('time_in');

            // Both kinds of visit
            $table->unsignedSmallInteger('pulse_rate')->nullable();
            $table->unsignedSmallInteger('respiration_rate')->nullable();

            // Illness
            $table->decimal('temperature', 4, 1)->nullable();
            $table->string('blood_pressure', 7)->nullable();
            $table->unsignedTinyInteger('spo2')->nullable();
            $table->json('disposition')->nullable();
            $table->string('accompanied_by', 100)->nullable();

            // Injury
            $table->string('conscious_state', 30)->nullable();
            $table->json('pulse_quality')->nullable();
            $table->json('respiration_quality')->nullable();
            $table->json('skin')->nullable();
            $table->boolean('parents_notified')->nullable();
            $table->json('referred_to')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('clinic_records', function (Blueprint $table) {
            $table->dropColumn([
                'visit_type', 'time_in', 'time_out', 'pulse_rate', 'respiration_rate',
                'temperature', 'blood_pressure', 'spo2', 'disposition', 'accompanied_by',
                'conscious_state', 'pulse_quality', 'respiration_quality', 'skin', 'parents_notified', 'referred_to',
            ]);
        });
    }
};
