<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Sleep;
use Throwable;

/**
 * Sends text messages to Philippine mobile numbers.
 *
 * SMS_DRIVER=log is the free test mode: the text is only written to
 * storage/logs. SMS_DRIVER=phone sends a real text from the clinic's Android
 * phone, using its SIM. The phone runs the "SMS Gateway for Android" app in
 * Local Server mode, on the same Wi-Fi as this computer.
 */
class SmsSender
{
    public const TEST = 'test';       // Only written to the log
    public const SENT = 'sent';       // The phone sent it
    public const WAITING = 'waiting'; // The phone has it but has not sent it yet
    public const FAILED = 'failed';

    // How many times to ask the phone, one second apart, if the text went out.
    private const CHECKS = 5;

    // Turns 09171234567, +63 917 123 4567 and similar into +639171234567.
    // Gives null when it is not a Philippine mobile number.
    public static function mobile(?string $number): ?string
    {
        $digits = preg_replace('/[\s().+-]/', '', (string) $number);

        return preg_match('/^(?:63|0)?(9\d{9})$/D', $digits, $match) ? '+63' . $match[1] : null;
    }

    public function isTestMode(): bool
    {
        return config('services.sms.driver') !== 'phone';
    }

    // Gives one of the results above.
    public function send(?string $number, string $message): string
    {
        $mobile = self::mobile($number);

        if (! $mobile) {
            return self::FAILED;
        }

        if ($this->isTestMode()) {
            Log::info("SMS test mode, not sent. To {$mobile}: {$message}");

            return self::TEST;
        }

        try {
            $response = $this->phone()->post('/message', [
                'textMessage' => ['text' => $message],
                'phoneNumbers' => [$mobile],
            ])->throw();
        } catch (Throwable $e) {
            Log::error('SMS not sent: ' . $e->getMessage());

            return self::FAILED;
        }

        return $this->result($response->json('id'));
    }

    // The phone accepts a text first and sends it a moment later, so ask it
    // what happened. For example, sending fails when the SIM has no signal.
    private function result(?string $id): string
    {
        for ($check = 0; $id && $check < self::CHECKS; $check++) {
            Sleep::for(1)->second();

            try {
                $message = $this->phone()->get("/message/{$id}")->throw();
            } catch (Throwable $e) {
                Log::warning('SMS status unknown: ' . $e->getMessage());
                break;
            }

            if (in_array($message->json('state'), ['Sent', 'Delivered'], true)) {
                return self::SENT;
            }

            if (in_array($message->json('state'), ['Failed', 'Cancelled'], true)) {
                Log::error('SMS not sent: ' . ($message->json('recipients.0.error') ?? 'the phone could not send it'));

                return self::FAILED;
            }
        }

        return self::WAITING;
    }

    private function phone(): PendingRequest
    {
        return Http::baseUrl((string) config('services.sms.url'))
            ->withBasicAuth((string) config('services.sms.username'), (string) config('services.sms.password'))
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout(10);
    }
}
