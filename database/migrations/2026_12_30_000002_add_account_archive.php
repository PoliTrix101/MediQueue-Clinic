<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Set while the account is in the archive. Nobody can log in with it then.
            $table->timestamp('archived_at')->nullable()->index();
        });

        // The history. Each time that an account goes into the archive is one row, which stays after it is restored.
        Schema::create('account_archives', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('reason', 50);
            $table->string('note')->nullable();
            $table->foreignId('archived_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('archived_at');
            $table->foreignId('restored_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('restored_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('account_archives');

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['archived_at']);
            $table->dropColumn('archived_at');
        });
    }
};
