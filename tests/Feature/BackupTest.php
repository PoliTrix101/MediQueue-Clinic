<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Backup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;
use ZipArchive;

/** Backups of the database. The programs of MySQL are played here, because the tests have no MySQL. */
class BackupTest extends TestCase
{
    use RefreshDatabase;

    private const DUMP = "INSERT INTO `students` VALUES (1,'Peñafrancia');\n-- Dump completed on 2026-12-30 10:00:00\n";

    private string $root;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-12-30 10:00:00');
        $this->root = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'mediqueue-test-' . bin2hex(random_bytes(6));
        File::makeDirectory("{$this->root}/storage/app/public/profile-photos", 0700, true);
        File::put("{$this->root}/storage/app/public/profile-photos/ana.jpg", 'a photo');
        $this->app->useStoragePath("{$this->root}/storage");
        config(['backup.folder' => "{$this->root}/backups", 'backup.copy_to' => null, 'backup.password' => null, 'backup.every_hours' => 4]);
        $this->dumps(self::DUMP);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->root);

        parent::tearDown();
    }

    private function dumps(string $sql, int $exitCode = 0): void
    {
        Process::swap(new \Illuminate\Process\Factory);
        Process::fake(['*' => Process::result($exitCode ? '' : $sql, $exitCode ? 'Access denied' : '', $exitCode)]);
    }

    private function files(string $folder = 'backups'): array
    {
        return array_map('basename', glob("{$this->root}/{$folder}/*.zip"));
    }

    // Backups are off in the tests, so the tests of the pages turn them on.
    private function turnOn(): void
    {
        $this->partialMock(Backup::class, fn ($mock) => $mock->shouldReceive('isOn')->andReturn(true));
    }

    public function test_a_backup_has_the_database_and_the_photos(): void
    {

        $path = app(Backup::class)->make();

        $this->assertSame(['memory-2026-12-30-100000.zip'], $this->files());
        $this->assertStringContainsString('Peñafrancia', app(Backup::class)->read($path));
        $zip = new ZipArchive;
        $zip->open($path);
        $this->assertSame('a photo', $zip->getFromName('photos/profile-photos/ana.jpg'));
        $zip->close();
        $this->assertFileExists("{$this->root}/backups/.htaccess");

        // Who is logged in is not kept, and a password never stands in a command.
        Process::assertRan(fn ($process) => str_contains(implode(' ', $process->command), '--ignore-table=:memory:.sessions'));
        Process::assertRan(fn ($process) => in_array('--no-data', $process->command, true) && in_array('sessions', $process->command, true));
        Process::assertDidntRun(fn ($process) => str_contains(implode(' ', $process->command), 'password='));
        Process::assertDidntRun(fn ($process) => PHP_OS_FAMILY === 'Windows' && empty($process->environment['SystemRoot']));
    }

    public function test_half_a_backup_is_never_kept(): void
    {
        $this->dumps("INSERT INTO `students` VALUES (1,'Ana');\n");
        $this->artisan('clinic:backup')->expectsOutputToContain('only copied in part')->assertFailed();

        $this->dumps('', 2);
        $this->artisan('clinic:backup')->expectsOutputToContain('Access denied')->assertFailed();

        $this->assertSame([], $this->files());
        $this->assertStringContainsString('Access denied', app(Backup::class)->problem());

        $this->dumps(self::DUMP);
        $this->artisan('clinic:backup')->assertSuccessful();
        $this->assertNull(app(Backup::class)->problem());
    }

    public function test_old_backups_are_removed_and_other_files_stay(): void
    {
        File::makeDirectory("{$this->root}/backups");
        $keep = [
            'memory-2026-12-29-080000.zip', 'memory-2026-12-29-120000.zip', // this week: all
            'memory-2026-12-10-160000.zip',                                 // this month: the last of the day
            'memory-2026-08-20-160000.zip',                                 // this year: the last of the month
            'memory-notes.zip', 'other-2020-01-01-080000.zip',              // not made by this system
        ];
        $remove = ['memory-2026-12-10-080000.zip', 'memory-2026-08-19-160000.zip', 'memory-2025-10-01-080000.zip'];
        foreach ([...$keep, ...$remove] as $name) {
            File::put("{$this->root}/backups/{$name}", 'x');
        }

        app(Backup::class)->make();

        $this->assertEqualsCanonicalizing([...$keep, 'memory-2026-12-30-100000.zip'], $this->files());
    }

    public function test_the_second_copy_is_locked(): void
    {
        config(['backup.copy_to' => "{$this->root}/usb", 'backup.password' => 'a long password']);

        // The USB drive is not plugged in: the backup on this computer is still made, and the admin is told.
        app(Backup::class)->make();
        $this->assertCount(1, $this->files());
        $this->assertDirectoryDoesNotExist("{$this->root}/usb");
        $this->assertStringContainsString('plug it in', app(Backup::class)->problem());

        File::makeDirectory("{$this->root}/usb");
        app(Backup::class)->make();
        $this->assertNull(app(Backup::class)->problem());

        $copy = "{$this->root}/usb/{$this->files('usb')[0]}";
        $this->assertTrue(app(Backup::class)->isLocked($copy));
        $this->assertStringNotContainsString('Dump completed', File::get($copy));
        $this->assertStringContainsString('Peñafrancia', app(Backup::class)->read($copy, 'a long password'));
        $this->expectExceptionMessage('password is not correct');
        app(Backup::class)->read($copy, 'wrong');
    }

    public function test_medical_records_do_not_leave_the_computer_without_a_password(): void
    {
        File::makeDirectory("{$this->root}/usb");
        config(['backup.copy_to' => "{$this->root}/usb"]);

        app(Backup::class)->make();

        $this->assertSame([], $this->files('usb'));
        $this->assertStringContainsString('BACKUP_PASSWORD', app(Backup::class)->problem());
    }

    public function test_opening_a_page_makes_a_backup_every_four_hours(): void
    {
        $this->turnOn();
        $this->get(route('login'))->assertOk();
        $this->assertSame([], $this->files()); // nobody is logged in

        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->get(route('admin.dashboard'))->assertOk()->assertSee('There is no backup yet.');
        $this->assertCount(1, $this->files());

        $this->travel(3)->hours();
        $this->get(route('admin.dashboard'))->assertSee('Last one: today at 10:00 AM. 1 kept on this computer.');
        $this->assertCount(1, $this->files());

        $this->travel(61)->minutes();
        $this->get(route('admin.dashboard'));
        $this->assertCount(2, $this->files());
    }

    public function test_a_failed_backup_never_breaks_a_page_and_is_tried_again(): void
    {
        $this->turnOn();
        $this->dumps('', 2);
        $this->actingAs(User::factory()->create(['role' => 'admin']));

        $this->get(route('admin.dashboard'))->assertOk()->assertDontSee('Check the backups.');
        $this->get(route('admin.dashboard'))->assertOk()->assertSee('Check the backups.')->assertSee('Access denied');

        $this->dumps(self::DUMP);
        $this->travel(11)->minutes();
        $this->get(route('admin.dashboard'))->assertOk();
        $this->assertCount(1, $this->files());
        $this->get(route('admin.dashboard'))->assertDontSee('Check the backups.');
    }

    public function test_only_the_admin_makes_a_backup_and_nobody_can_download_one(): void
    {
        $this->turnOn();
        $this->actingAs(User::factory()->create(['role' => 'nurse']))->post(route('admin.backup.store'))->assertForbidden();

        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->post(route('admin.backup.store'))->assertRedirect(route('admin.dashboard'))->assertSessionHas('success');
        $this->assertCount(1, $this->files());
        $this->get(route('admin.dashboard'))->assertOk()->assertSee('Back up now')->assertDontSee('.zip')->assertDontSee($this->root);
    }

    public function test_restoring_changes_nothing_before_the_file_is_good_and_the_answer_is_yes(): void
    {
        $path = app(Backup::class)->make();
        File::put("{$this->root}/broken.zip", 'not a zip');
        $user = User::factory()->create();

        $this->artisan('clinic:restore', ['file' => "{$this->root}/broken.zip"])->expectsOutputToContain('cannot be opened')->assertFailed();
        $this->artisan('clinic:restore', ['file' => $path])
            ->expectsConfirmation('Do you want to go on?', 'no')
            ->expectsOutputToContain('Nothing was changed.')
            ->assertSuccessful();
        $this->artisan('clinic:restore', ['file' => $path, '--try' => 'x`; DROP DATABASE mediqueue'])->expectsOutputToContain('small letters')->assertFailed();

        $this->assertModelExists($user);
        Process::assertDidntRun(fn ($process) => str_ends_with($process->command[0], 'mysql'));
    }

    public function test_photos_are_never_restored_outside_their_folder(): void
    {
        $zip = new ZipArchive;
        $zip->open($path = "{$this->root}/bad.zip", ZipArchive::CREATE);
        $zip->addFromString('photos/profile-photos/ben.jpg', 'ben');
        $zip->addFromString('photos/../../../evil.php', 'evil');
        $zip->close();

        $this->assertSame(1, app(Backup::class)->restorePhotos($path));
        $this->assertSame('ben', File::get("{$this->root}/storage/app/public/profile-photos/ben.jpg"));
        $this->assertSame([], File::glob("{$this->root}/{,*/,*/*/}evil.php", GLOB_BRACE));
    }
}
