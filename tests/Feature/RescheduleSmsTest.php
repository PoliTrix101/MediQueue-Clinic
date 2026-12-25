<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Student;
use App\Models\User;
use App\Services\SmsSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Sleep;
use Tests\TestCase;

class RescheduleSmsTest extends TestCase
{
    use RefreshDatabase;

    private User $nurse;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-03-10 07:00:00');
        Http::preventStrayRequests();
        Sleep::fake();
        config(['services.sms' => ['driver' => 'phone', 'url' => 'http://phone.test:8080', 'username' => 'sms', 'password' => 'test-password']]);

        $this->nurse = User::factory()->create(['role' => 'nurse']);
        DB::table('nurse_schedules')->insert(['nurse_id' => $this->nurse->id, 'schedule_date' => '2026-03-11', 'status' => 'in']);
    }

    private function appointment(?string $number = '0917 123 4567'): Appointment
    {
        $user = User::factory()->create(['role' => 'user']);
        $student = Student::create(['user_id' => $user->id, 'student_id' => 'S-' . $user->id, 'first_name' => 'Ana', 'last_name' => 'Cruz', ...self::CONTACTS, 'contact_number' => $number]);

        return Appointment::create([
            'student_id' => $student->id,
            'appointment_date' => '2026-03-10',
            'appointment_time' => '09:00',
            'reason' => 'Headache',
            'status' => 'pending',
        ]);
    }

    private function move(Appointment $appointment, bool $sms = true)
    {
        return $this->actingAs($this->nurse)->post(route('nurse.appointment.reschedule.save', $appointment->id), [
            'appointment_date' => '2026-03-11',
            'appointment_time' => '10:30',
            'reschedule_reason' => 'Private note',
        ] + ($sms ? ['send_sms' => '1'] : []));
    }

    private function assertMoved(Appointment $appointment): void
    {
        $this->assertSame('2026-03-11', $appointment->fresh()->appointment_date->toDateString());
    }

    public function test_a_ticked_box_texts_the_new_schedule_without_health_details(): void
    {
        Http::fakeSequence('phone.test:8080/*')
            ->push(['id' => 'abc', 'state' => 'Pending'], 202)
            ->push(['id' => 'abc', 'state' => 'Processed'])
            ->push(['id' => 'abc', 'state' => 'Sent']);
        $appointment = $this->appointment();
        $this->actingAs($this->nurse)->post(route('nurse.appointment.approve', $appointment->id));

        $this->move($appointment)->assertSessionHas('success', fn ($text) => str_contains($text, 'A text message was sent'))->assertSessionMissing('error');

        Http::assertSentInOrder([
            fn ($request) => $request->method() === 'POST'
                && $request->url() === 'http://phone.test:8080/message'
                && $request->hasHeader('Authorization', 'Basic ' . base64_encode('sms:test-password'))
                && $request->data() === [
                    'textMessage' => ['text' => 'LLCC Clinic: Your appointment was moved to Wed, Mar 11, 10:30 AM. Your queue number is 6.'],
                    'phoneNumbers' => ['+639171234567'],
                ],
            fn ($request) => $request->method() === 'GET' && $request->url() === 'http://phone.test:8080/message/abc',
            fn ($request) => $request->method() === 'GET' && $request->url() === 'http://phone.test:8080/message/abc',
        ]);
    }

    public function test_no_text_is_sent_when_the_box_is_not_ticked(): void
    {
        Http::fake();
        $this->move($appointment = $this->appointment(), sms: false)->assertSessionHas('success');

        Http::assertNothingSent();
        $this->assertMoved($appointment);
    }

    public function test_a_failed_text_keeps_the_new_schedule_and_warns_the_nurse(): void
    {
        // Wrong password, phone not reachable, then accepted but not sent by the SIM.
        Http::fakeSequence('phone.test:8080/*')
            ->push('', 401)
            ->pushFailedConnection()
            ->push(['id' => 'abc', 'state' => 'Pending'], 202)
            ->push(['id' => 'abc', 'state' => 'Failed', 'recipients' => [['error' => 'RESULT_ERROR_NO_SERVICE']]]);

        foreach (range(1, 3) as $try) {
            $appointment = $this->appointment();
            $this->move($appointment)->assertSessionHas(['success', 'error']);
            $this->assertMoved($appointment);
            $appointment->delete();
        }
    }

    public function test_the_nurse_is_told_when_the_phone_has_not_sent_the_text_yet(): void
    {
        Http::fake(['phone.test:8080/*' => Http::response(['id' => 'abc', 'state' => 'Pending'], 202)]);

        $this->move($this->appointment())
            ->assertSessionHas('success', fn ($text) => str_contains($text, 'still waiting on the clinic phone'))->assertSessionMissing('error');
        Http::assertSentCount(6);
    }

    public function test_test_mode_only_writes_to_the_log(): void
    {
        config(['services.sms.driver' => 'log']);
        Http::fake();
        Log::spy();
        $appointment = $this->appointment();

        $this->actingAs($this->nurse)->get(route('nurse.appointment.reschedule', $appointment->id))->assertSee('Test mode');
        $this->move($appointment)->assertSessionHas('success', fn ($text) => str_contains($text, 'no real text was sent'));

        Http::assertNothingSent();
        Log::shouldHaveReceived('info')->once()->withArgs(fn ($text) => str_contains($text, 'It still needs approval.') && ! str_contains($text, 'Private note'));
    }

    public function test_only_philippine_mobile_numbers_can_be_texted(): void
    {
        foreach (['09171234567', '+63 917 123 4567', '639171234567', '0917-123-4567', '9171234567'] as $number) {
            $this->assertSame('+639171234567', SmsSender::mobile($number));
        }
        foreach ([null, '', 'none', '0917123456', '091712345678', '0322345678', '+14155550123'] as $number) {
            $this->assertNull(SmsSender::mobile($number));
        }

        Http::fake();
        $appointment = $this->appointment(null);
        $this->actingAs($this->nurse)->get(route('nurse.appointment.reschedule', $appointment->id))->assertSee('no valid mobile number');
        $this->move($appointment)->assertSessionHas(['success', 'error']);

        Http::assertNothingSent();
        $this->assertMoved($appointment);
    }
}
