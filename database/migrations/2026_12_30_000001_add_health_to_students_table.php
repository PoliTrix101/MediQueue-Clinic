<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            // What the nurse must know before giving medicine. Empty means that nobody has asked yet.
            $table->text('allergies')->nullable()->after('guardian_contact');
            $table->text('health_conditions')->nullable()->after('allergies');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn(['allergies', 'health_conditions']);
        });
    }
};
