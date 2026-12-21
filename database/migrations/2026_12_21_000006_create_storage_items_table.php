<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('storage_items', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20)->index();
            $table->string('name');
            $table->string('other_names')->nullable();
            $table->string('unit', 20);
            $table->unsignedInteger('quantity')->default(0);
            // The item counts as low once the quantity is at or below this.
            $table->unsignedInteger('low_stock_at')->default(10);
            $table->date('expires_on')->nullable();
            $table->string('location')->nullable();
            $table->text('used_for')->nullable();

            // Medicines only
            $table->string('strength')->nullable();
            $table->text('how_to_take')->nullable();
            $table->text('side_effects')->nullable();
            $table->text('warnings')->nullable();

            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('storage_items');
    }
};
