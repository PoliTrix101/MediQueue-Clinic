<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // True while the account still has the password the admin gave.
            $table->boolean('must_change_password')->default(false)->after('password');
        });

        Schema::table('students', function (Blueprint $table) {
            // Staff share the clinic profile of students. Only staff have a position.
            $table->string('position')->nullable()->after('last_name');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn('position');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('must_change_password');
        });
    }
};
