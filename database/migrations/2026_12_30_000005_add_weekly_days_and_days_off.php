<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // The days that a nurse is in every week, 1 (Monday) to 7 (Sunday). Empty until the nurse chooses them.
        Schema::table('users', function (Blueprint $table) {
            $table->json('weekly_days')->nullable()->after('nurse_position');
        });

        // The clinic is closed on these dates for every nurse, such as holidays.
        Schema::create('days_off', function (Blueprint $table) {
            $table->id();
            $table->date('first_date');
            $table->date('last_date')->index();
            $table->string('name', 60);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('days_off');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('weekly_days');
        });
    }
};
