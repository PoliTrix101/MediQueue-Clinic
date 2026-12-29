<?php

namespace Tests\Feature;

use App\Models\StorageItem;
use App\Models\User;
use Database\Seeders\MedInventorySeeder;
use Database\Seeders\StorageSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StorageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->actingAs(User::factory()->create(['role' => 'nurse']));
    }

    private function item(array $values = []): StorageItem
    {
        return StorageItem::create($values + ['type' => 'medicine', 'name' => 'Paracetamol', 'unit' => 'tablets', 'quantity' => 100, 'low_stock_at' => 10]);
    }

    private function names(array $filters): array
    {
        return $this->get(route('nurse.storage', $filters))->assertOk()->viewData('items')->pluck('name')->all();
    }

    private function stock(StorageItem $item, string $change, $amount)
    {
        return $this->post(route('nurse.storage.stock', $item), ['change' => $change, 'amount' => $amount]);
    }

    public function test_nurse_can_add_view_edit_and_remove_a_medicine(): void
    {
        $this->get(route('nurse.storage'))->assertOk()->assertSee('Storage is empty');
        $this->get(route('nurse.storage.create'))->assertOk();

        $values = [
            'type' => 'medicine', 'name' => 'Cetirizine', 'strength' => '10 mg', 'unit' => 'tablets', 'quantity' => 40,
            'low_stock_at' => 5, 'expires_on' => '2030-01-31', 'location' => 'Cabinet A', 'used_for' => 'Allergy',
            'how_to_take' => 'One tablet a day', 'side_effects' => 'Sleepiness', 'warnings' => 'Avoid alcohol',
        ];
        $this->post(route('nurse.storage.store'), $values)->assertSessionHasNoErrors();
        $item = StorageItem::sole();

        $this->get(route('nurse.storage.show', $item))->assertOk()
            ->assertSee('Cetirizine 10 mg')->assertSee('40 tablets')->assertSee('January 31, 2030')
            ->assertSee('One tablet a day')->assertSee('Sleepiness')->assertSee('Avoid alcohol');

        // The quantity has its own form, so editing the details leaves it alone.
        $this->get(route('nurse.storage.edit', $item))->assertOk()->assertSee('2030-01-31');
        $this->put(route('nurse.storage.update', $item), ['location' => 'Cabinet B', 'quantity' => 1] + $values)->assertSessionHasNoErrors();
        $this->assertSame(['Cabinet B', 40], [$item->refresh()->location, $item->quantity]);

        $this->delete(route('nurse.storage.destroy', $item))->assertRedirect(route('nurse.storage'));
        $this->assertSame(0, StorageItem::count());
    }

    public function test_only_medicines_keep_medicine_information(): void
    {
        $item = $this->item(['strength' => '500 mg', 'how_to_take' => 'After food']);

        $this->put(route('nurse.storage.update', $item), ['type' => 'supply', 'name' => 'Gauze', 'unit' => 'pieces', 'low_stock_at' => 5])->assertSessionHasNoErrors();

        $this->assertNull($item->refresh()->strength);
        $this->assertNull($item->how_to_take);
        $this->get(route('nurse.storage.show', $item))->assertOk()->assertDontSee('How to take');
    }

    public function test_the_dashboard_warns_about_the_stock(): void
    {
        $this->item(['quantity' => 50, 'expires_on' => today()->addYear()]);
        $page = fn () => $this->get(route('nurse.dashboard'))->assertOk();
        $page()->assertDontSee('Check the storage');

        $this->item(['name' => 'Gauze', 'quantity' => 0]);
        $page()->assertSee('1 low or out of stock')->assertSee('alert stock-alert alert-warn', false)->assertDontSee('expired');

        $this->item(['name' => 'Syrup', 'quantity' => 50, 'expires_on' => today()->subDay()]);
        $this->item(['name' => 'Balm', 'quantity' => 50, 'expires_on' => today()->addDays(60)]);
        $page()->assertSee('1 expired')->assertSee('1 expiring soon')->assertSee('alert stock-alert alert-bad', false);
    }

    public function test_search_and_filters(): void
    {
        $this->item(['used_for' => 'Fever, headache', 'other_names' => 'Biogesic', 'expires_on' => today()->subDay()]);
        $this->item(['name' => 'Ibuprofen', 'used_for' => 'Headache', 'quantity' => 10, 'expires_on' => today()]);
        $this->item(['name' => 'Loperamide', 'quantity' => 0, 'expires_on' => today()->subYear()]);
        $this->item(['name' => 'Gauze', 'type' => 'supply', 'location' => 'Shelf 9', 'expires_on' => today()->addDays(60)]);
        $this->item(['name' => 'Thermometer', 'type' => 'equipment', 'expires_on' => today()->addDays(61)]);

        $this->assertSame(['Paracetamol'], $this->names(['search' => 'biogesic']));
        $this->assertSame(['Ibuprofen', 'Paracetamol'], $this->names(['search' => 'headache']));
        $this->assertSame(['Gauze'], $this->names(['search' => 'shelf 9']));
        $this->assertSame([], $this->names(['search' => 'headache', 'type' => 'supply']));
        $this->assertSame(['Thermometer'], $this->names(['type' => 'equipment']));
        $this->assertSame(['Ibuprofen', 'Loperamide'], $this->names(['status' => 'low']));
        $this->assertSame(['Loperamide'], $this->names(['status' => 'out']));
        $this->assertSame(['Gauze', 'Ibuprofen'], $this->names(['status' => 'expiring']));
        $this->assertSame(['Paracetamol'], $this->names(['status' => 'expired']));
        $this->assertCount(5, $this->names(['type' => 'x', 'status' => 'delete']));

        // The labels on the page agree with the filters.
        foreach (['expiring', 'expired'] as $status) {
            foreach (StorageItem::query()->$status()->get() as $item) {
                $this->assertSame($status, $item->expiry_status);
            }
        }
        $this->assertNull(StorageItem::firstWhere('name', 'Thermometer')->expiry_status);
        $this->assertNull(StorageItem::firstWhere('name', 'Loperamide')->expiry_status);
    }

    public function test_stock_can_be_taken_added_and_corrected_but_never_goes_below_zero(): void
    {
        $item = $this->item(['quantity' => 5]);

        $this->stock($item, 'take', 6)->assertSessionHasErrors('amount');
        $this->stock($item, 'take', 0)->assertSessionHasErrors('amount');
        $this->stock($item, 'take', -3)->assertSessionHasErrors('amount');
        $this->stock($item, 'steal', 1)->assertSessionHasErrors('change');
        $this->assertSame(5, $item->refresh()->quantity);

        $this->stock($item, 'take', 4)->assertSessionHasNoErrors();
        $this->assertSame('1 tablet', $item->refresh()->amount);
        $this->stock($item, 'add', 20)->assertSessionHasNoErrors();
        $this->assertSame(21, $item->refresh()->quantity);
        $this->stock($item, 'set', 0)->assertSessionHasNoErrors();
        $this->stock($item, 'set', 0)->assertSessionHasNoErrors();
        $this->assertSame('out', $item->refresh()->stock_status);
    }

    public function test_expiry_date_can_be_set_while_updating_stock(): void
    {
        $item = $this->item(['quantity' => 0]);
        $update = fn (string $change, array $values) => $this->post(route('nurse.storage.stock', $item), ['change' => $change, 'amount' => 5] + $values);
        $date = fn () => $item->refresh()->expires_on?->format('Y-m-d');

        $update('add', ['expires_on' => '2030-05-31'])->assertSessionHasNoErrors();
        $this->assertSame(['2030-05-31', 5], [$date(), $item->quantity]);

        // Not sent, or taking out: the date stays.
        $update('add', [])->assertSessionHasNoErrors();
        $update('take', ['expires_on' => '2031-01-01'])->assertSessionHasNoErrors();
        $this->assertSame('2030-05-31', $date());

        $update('add', ['expires_on' => 'soon'])->assertSessionHasErrors('expires_on');
        $update('set', ['expires_on' => '2029-02-01'])->assertSessionHasNoErrors();
        $this->assertSame('2029-02-01', $date());
        $update('set', ['expires_on' => ''])->assertSessionHasNoErrors();
        $this->assertNull($date());
    }

    public function test_expired_stock_cannot_be_given_out(): void
    {
        $item = $this->item(['quantity' => 50, 'expires_on' => today()->subDay()]);

        $this->get(route('nurse.storage.show', $item))->assertOk()->assertSee('Do not give it to patients');
        $this->stock($item, 'take', 5)->assertSessionHasErrors('amount');
        $this->assertSame(50, $item->refresh()->quantity);

        // Thrown away, so the item can take new stock again.
        $this->stock($item, 'set', 0)->assertSessionHasNoErrors();

        // The last day itself is still fine.
        $this->stock($this->item(['quantity' => 5, 'expires_on' => today()]), 'take', 5)->assertSessionHasNoErrors();
    }

    public function test_new_stock_with_another_expiry_date_is_a_separate_batch(): void
    {
        $old = $this->item(['quantity' => 50, 'strength' => '500 mg', 'expires_on' => today()->subDay()]);
        $add = fn (?string $date, int $amount = 10) => $this->post(route('nurse.storage.stock', $old), ['change' => 'add', 'amount' => $amount, 'expires_on' => $date]);

        $add('2099-01-31')->assertSessionHasNoErrors();
        $new = StorageItem::latest('id')->first();
        $this->assertSame([10, '2099-01-31', 'Paracetamol 500 mg'], [$new->quantity, $new->expires_on->toDateString(), $new->title]);
        $this->assertSame([50, 'expired'], [$old->refresh()->quantity, $old->expiry_status]);

        // The same date again joins that batch, and no date is a batch of its own.
        $add('2099-01-31', 5)->assertRedirect(route('nurse.storage.show', $new));
        $add(null)->assertSessionHasNoErrors();
        $add(null)->assertSessionHasNoErrors();
        $this->assertSame([50, 15, 20], StorageItem::orderBy('id')->pluck('quantity')->all());

        $add('2099-01-31', 1000000)->assertSessionHasErrors('amount');
        $this->assertSame(15, $new->refresh()->quantity);
    }

    public function test_only_nurses_can_open_storage(): void
    {
        $item = $this->item();

        foreach (['admin', 'user', 'staff'] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]));
            $this->get(route('nurse.storage'))->assertForbidden();
            $this->post(route('nurse.storage.stock', $item))->assertForbidden();
            $this->delete(route('nurse.storage.destroy', $item))->assertForbidden();
        }
    }

    public function test_inventory_sheet_is_added_once_and_keeps_newer_counts(): void
    {
        $this->seed(MedInventorySeeder::class);
        $this->assertSame(14, StorageItem::count());

        $ventomax = StorageItem::firstWhere('other_names', 'Ventomax');
        $this->assertSame([486, '2027-02-28'], [$ventomax->quantity, $ventomax->expires_on->format('Y-m-d')]);
        $this->assertCount(3, $this->names(['search' => 'salbutamol']));

        // Strength, form and stock each have their own column.
        $this->get(route('nurse.storage', ['search' => 'ventomax']))->assertOk()
            ->assertSeeInOrder(["<td>2\u{A0}mg</td>", '<td>Tablet</td>', '<span class="num">486</span>'], false);
        $this->assertSame(['Inhaler', 'Lozenge', 'Nebule'], StorageItem::whereIn('other_names', ['Salbusol', 'Difflam', 'Asmalin'])->orderBy('id')->get()->map->form->all());
        $this->assertSame("3\u{A0}mg / 1.33\u{A0}mg", StorageItem::firstWhere('other_names', 'Difflam')->strength_label);
        $this->assertSame("1\u{A0}mg/mL", StorageItem::firstWhere('other_names', 'Asmalin')->strength_label);

        $this->stock($ventomax, 'take', 6)->assertSessionHasNoErrors();
        $this->seed(MedInventorySeeder::class);

        $this->assertSame(14, StorageItem::count());
        $this->assertSame(480, $ventomax->refresh()->quantity);
    }

    public function test_starter_list_has_no_stock_and_never_changes_existing_items(): void
    {
        $mine = $this->item(['strength' => '500 mg', 'used_for' => 'My own text']);

        $this->seed(StorageSeeder::class);
        $count = StorageItem::count();
        $this->seed(StorageSeeder::class);

        $this->assertSame($count, StorageItem::count());
        $this->assertSame(['My own text', 100], [$mine->refresh()->used_for, $mine->quantity]);
        $this->assertSame(100, (int) StorageItem::sum('quantity'));
        $this->get(route('nurse.storage', ['search' => 'paracetamol']))->assertOk();
    }
}
