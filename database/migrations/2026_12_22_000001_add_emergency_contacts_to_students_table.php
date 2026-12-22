<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            // Who the clinic calls in an emergency, and the student's parent or guardian.
            $table->string('emergency_name', 100)->nullable()->after('address');
            $table->string('emergency_relationship', 50)->nullable()->after('emergency_name');
            $table->string('emergency_contact', 30)->nullable()->after('emergency_relationship');
            $table->string('guardian_name', 100)->nullable()->after('emergency_contact');
            $table->string('guardian_contact', 30)->nullable()->after('guardian_name');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn(['emergency_name', 'emergency_relationship', 'emergency_contact', 'guardian_name', 'guardian_contact']);
        });
    }
};
