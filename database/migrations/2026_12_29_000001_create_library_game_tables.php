<?php

use Database\Seeders\LibraryMedicineSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Educational Horror Mode: its medicines, the best score of every player, and what they get wrong. */
    public function up(): void
    {
        Schema::create('library_medicines', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80)->unique();
            $table->string('drug_class', 120);
            $table->string('definition', 120)->unique(); // the answer in the game, so two medicines never share one
            $table->string('common_use');
            $table->timestamps();
        });

        Schema::create('library_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('best_score')->default(0)->index();
            $table->unsignedInteger('best_books')->default(0);
            $table->unsignedInteger('runs')->default(0);
            $table->unsignedInteger('wins')->default(0);
            $table->timestamps();
        });

        Schema::create('library_misses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('library_medicine_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('times')->default(0);
            $table->timestamps();
            $table->unique(['user_id', 'library_medicine_id']);
        });

        // The game cannot be played without medicines, so the starter list comes with the tables.
        (new LibraryMedicineSeeder)->run();
    }

    public function down(): void
    {
        Schema::dropIfExists('library_misses');
        Schema::dropIfExists('library_scores');
        Schema::dropIfExists('library_medicines');
    }
};
