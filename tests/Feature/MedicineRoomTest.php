<?php

namespace Tests\Feature;

use App\Models\StorageItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MedicineRoomTest extends TestCase
{
    use RefreshDatabase;

    private function medicine(array $values = []): StorageItem
    {
        return StorageItem::create($values + ['type' => 'medicine', 'name' => 'Paracetamol', 'strength' => '500 mg', 'unit' => 'tablets', 'quantity' => 100, 'low_stock_at' => 10]);
    }

    public function test_the_storage_room_shows_every_medicine_and_nothing_else(): void
    {
        $this->medicine(['other_names' => 'Biogesic', 'used_for' => 'Fever', 'how_to_take' => 'After food', 'side_effects' => 'Nausea', 'warnings' => 'Not too much']);
        $this->medicine(['name' => 'Cetirizine', 'strength' => null]);
        StorageItem::create(['type' => 'supply', 'name' => 'Face Mask', 'unit' => 'pieces', 'quantity' => 5, 'low_stock_at' => 1]);

        $this->getJson(route('clinic.medicines'))->assertOk()->assertJsonCount(2)
            ->assertJsonPath('0.name', 'Cetirizine')
            ->assertJsonPath('0.strength', null)
            ->assertJsonPath('1', [
                'name' => 'Paracetamol', 'strength' => "500\u{A0}mg", 'form' => 'Tablet', 'unit' => 'tablets', 'available' => true,
                'other_names' => 'Biogesic', 'used_for' => 'Fever', 'how_to_take' => 'After food', 'side_effects' => 'Nausea', 'warnings' => 'Not too much',
            ]);
    }

    public function test_visitors_do_not_see_what_only_nurses_should_know(): void
    {
        $this->medicine(['quantity' => 4321, 'location' => 'Cabinet Z', 'expires_on' => '2099-05-17', 'notes' => 'Key is under the mat']);

        $this->assertGuest();
        $answer = $this->getJson(route('clinic.medicines'))->assertOk()->getContent();
        foreach (['4321', 'Cabinet', '2099', 'Key is'] as $secret) {
            $this->assertStringNotContainsString($secret, $answer);
        }
    }

    public function test_batches_are_one_medicine_and_expired_stock_does_not_count(): void
    {
        $this->medicine(['expires_on' => today()->subDay()]);
        $this->getJson(route('clinic.medicines'))->assertJsonCount(1)->assertJsonPath('0.available', false);

        $this->medicine(['quantity' => 0, 'used_for' => 'Fever']);
        $this->getJson(route('clinic.medicines'))->assertJsonCount(1)->assertJsonPath('0.available', false)->assertJsonPath('0.used_for', 'Fever');

        $this->medicine(['expires_on' => today()]);
        $this->getJson(route('clinic.medicines'))->assertJsonCount(1)->assertJsonPath('0.available', true);

        // Another strength is another medicine.
        $this->medicine(['strength' => '250 mg']);
        $this->getJson(route('clinic.medicines'))->assertJsonCount(2);
    }

    public function test_an_empty_storage_room_is_not_an_error(): void
    {
        $this->getJson(route('clinic.medicines'))->assertOk()->assertExactJson([]);
    }
}
