<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\ClinicRecord;
use App\Models\GivenItem;
use App\Models\StorageItem;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** What the nurse gives in a visit is taken out of storage. */
class GivenItemsTest extends TestCase
{
    use RefreshDatabase;

    private Appointment $visit;

    private StorageItem $paracetamol;

    private StorageItem $gauze;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 09:00:00');
        $ana = User::factory()->create(['role' => 'user'])->student()->create(['student_id' => 'S-1', 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS]);
        $this->visit = Appointment::create([
            'student_id' => $ana->id, 'appointment_date' => today(), 'appointment_time' => '09:00', 'status' => 'in_consultation', 'walk_in' => true,
        ]);
        $this->paracetamol = $this->item(['name' => 'Paracetamol', 'strength' => '500 mg', 'quantity' => 10]);
        $this->gauze = $this->item(['type' => 'supply', 'name' => 'Gauze', 'unit' => 'pieces', 'quantity' => 5]);
        $this->actingAs(User::factory()->create(['role' => 'nurse']));
    }

    private function item(array $values): StorageItem
    {
        return StorageItem::create($values + ['type' => 'medicine', 'unit' => 'tablets', 'low_stock_at' => 2]);
    }

    private function form()
    {
        return $this->get(route('nurse.consultation', $this->visit->id))->assertOk();
    }

    private function complete(array $given, array $more = [])
    {
        return $this->from(route('nurse.consultation', $this->visit->id))->post(route('nurse.consultation.complete', $this->visit->id), $more + [
            'visit_type' => 'illness', 'symptoms' => 'Fever', 'treatment' => 'Rest', 'given' => $given,
        ]);
    }

    private function stock(): array
    {
        return [$this->paracetamol->fresh()->quantity, $this->gauze->fresh()->quantity];
    }

    public function test_the_stock_goes_down_and_the_record_says_what_was_given(): void
    {
        $this->form()->assertSee('Paracetamol 500 mg (10 tablets)')->assertSee('Gauze (5 pieces)');
        $this->complete([$this->paracetamol->id => '2', $this->gauze->id => '1'], ['medicine_given' => 'Own inhaler'])->assertSessionHasNoErrors();

        $this->assertSame([8, 4], $this->stock());
        $record = ClinicRecord::sole();
        $text = "Paracetamol 500 mg, 2 tablets\nGauze, 1 piece\nOwn inhaler";
        $this->assertSame($text, $record->noteDetails()['Medication given']);
        $this->get(route('nurse.clinic.records.show', $record->id))->assertOk()->assertSee($text);
        $this->get(route('nurse.storage.show', $this->paracetamol))->assertOk()->assertSee('Last given in visits')->assertSee('Ana Cruz')->assertSee('2 tablets');
        $this->actingAs($this->visit->student->user)->get(route('student.history'))->assertOk()->assertSee('Medicine given')->assertSee($text);
    }

    public function test_an_injury_can_use_supplies(): void
    {
        $this->complete([$this->gauze->id => 3], ['visit_type' => 'injury', 'medicine_given' => 'Hidden'])->assertSessionHasNoErrors();

        $this->assertSame([10, 2], $this->stock());
        $this->assertSame('Gauze, 3 pieces', ClinicRecord::sole()->noteDetails()['Medicine and supplies used']);
        $this->actingAs($this->visit->student->user)->get(route('student.history'))->assertOk()->assertSee('Medicine and supplies used')->assertSee('Gauze, 3 pieces');
    }

    public function test_more_than_the_stock_saves_nothing(): void
    {
        $this->complete([$this->paracetamol->id => 11, $this->gauze->id => 1])
            ->assertSessionHasErrors(['given.' . $this->paracetamol->id => 'You can give at most 10 tablets of Paracetamol 500 mg.']);

        $this->assertSame([10, 5], $this->stock());
        $this->assertSame(0, ClinicRecord::count() + GivenItem::count());
        $this->assertSame('in_consultation', $this->visit->fresh()->status);
        // What was chosen is still in the form.
        $this->form()->assertSee('name="given[' . $this->paracetamol->id . ']" class="input" value="11"', false);

        foreach (['', '0', '-1', '1.5', 'two'] as $wrong) {
            $this->complete([$this->paracetamol->id => $wrong])->assertSessionHasErrors('given.' . $this->paracetamol->id);
        }
        $this->assertSame([10, 5], $this->stock());
    }

    public function test_expired_medicine_equipment_and_removed_items_are_not_given(): void
    {
        $old = $this->item(['name' => 'Old Syrup', 'quantity' => 4, 'expires_on' => '2026-03-09']);
        $today = $this->item(['name' => 'Last Day Syrup', 'quantity' => 4, 'expires_on' => '2026-03-10']);
        $scale = $this->item(['name' => 'Scale', 'type' => 'equipment', 'unit' => 'pieces', 'quantity' => 1]);
        $this->item(['name' => 'Empty Bottle', 'quantity' => 0]);

        $this->form()->assertSee('Last Day Syrup')->assertDontSee('Old Syrup')->assertDontSee('Scale')->assertDontSee('Empty Bottle');

        $this->complete([$old->id => 1])->assertSessionHasErrors(['given.' . $old->id => 'Old Syrup expired on March 9, 2026. Do not give it.']);
        $this->complete([$scale->id => 1])->assertSessionHasErrors('given.' . $scale->id);
        $this->complete([999 => 1])->assertSessionHasErrors('given.999');
        $this->assertSame(0, ClinicRecord::count());

        $this->complete([$today->id => 1])->assertSessionHasNoErrors();
        $this->assertSame(3, $today->fresh()->quantity);
    }

    public function test_correcting_a_record_takes_out_or_puts_back_the_difference(): void
    {
        $this->complete([$this->paracetamol->id => 4]);
        $this->form()->assertSee('value="4"', false)->assertSee('the stock changes too');

        // 6 are left and 4 are already with the student, so 10 is the most.
        $this->complete([$this->paracetamol->id => 11])->assertSessionHasErrors(['given.' . $this->paracetamol->id => 'You can give at most 10 tablets of Paracetamol 500 mg.']);
        $this->complete([$this->paracetamol->id => 10])->assertSessionHasNoErrors();
        $this->assertSame([0, 5], $this->stock());

        $this->form()->assertSee('Paracetamol 500 mg (0 tablets)');
        $this->complete([$this->paracetamol->id => 1, $this->gauze->id => 2])->assertSessionHasNoErrors();
        $this->assertSame([9, 3], $this->stock());

        $this->complete([])->assertSessionHasNoErrors();
        $this->assertSame([10, 5, 0], [...$this->stock(), GivenItem::count()]);
        $this->assertSame('Paracetamol 500 mg, 1 tablet' . "\n" . 'Gauze, 2 pieces', ClinicRecord::sole()->corrections[0]->details[0]['from']);

        // Saving again without a change is no correction and moves no stock.
        $this->complete([]);
        $this->assertSame(3, ClinicRecord::sole()->corrections()->count());
    }

    public function test_the_record_stays_true_when_the_item_is_removed_from_storage(): void
    {
        $this->complete([$this->paracetamol->id => 2]);
        $this->delete(route('nurse.storage.destroy', $this->paracetamol))->assertSessionHasNoErrors();

        $this->form()->assertSee('not in the storage list any more');
        $this->complete([])->assertSessionHasNoErrors();
        $this->assertSame('Paracetamol 500 mg, 2 tablets', ClinicRecord::sole()->noteDetails()['Medication given']);
    }

    public function test_the_choice_is_kept_in_the_draft_without_touching_the_stock(): void
    {
        $this->postJson(route('nurse.consultation.draft', $this->visit->id), ['given' => [$this->paracetamol->id => '3'], 'symptoms' => 'Fever'])->assertOk();

        $this->assertSame([10, 5], $this->stock());
        $this->form()->assertSee('name="given[' . $this->paracetamol->id . ']" class="input" value="3"', false);

        $this->postJson(route('nurse.consultation.draft', $this->visit->id), ['symptoms' => 'Fever'])->assertOk();
        $this->form()->assertDontSee('value="3"', false);
    }

    public function test_only_nurses_can_complete_a_visit(): void
    {
        $this->actingAs($this->visit->student->user);
        $this->complete([$this->paracetamol->id => 1])->assertStatus(403);
        $this->assertSame([10, 5], $this->stock());
    }
}
