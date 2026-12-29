<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // What the nurse took from storage for a visit.
    public function up(): void
    {
        Schema::create('given_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('clinic_record_id')->constrained()->cascadeOnDelete();
            $table->foreignId('storage_item_id')->nullable()->constrained()->nullOnDelete();
            // A copy, so that the record still says what was given after the item is renamed or removed.
            $table->string('name');
            $table->string('unit', 20);
            $table->unsignedInteger('quantity');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('given_items');
    }
};
