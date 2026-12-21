<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->enum('status', [
                'pending',
                'approved',
                'in_consultation',
                'cancelled',
                'completed',
            ])->default('pending')->change();
        });
    }

    public function down(): void
    {
        DB::table('appointments')
            ->where('status', 'in_consultation')
            ->update(['status' => 'pending']);

        Schema::table('appointments', function (Blueprint $table) {
            $table->enum('status', [
                'pending',
                'approved',
                'cancelled',
                'completed',
            ])->default('pending')->change();
        });
    }
};
