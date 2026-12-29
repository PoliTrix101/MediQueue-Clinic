<?php
/* Prints the page of the game (resources/views/maze.blade.php) as an account sees it. The account is made up and is not saved: the database is not touched. */
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
config(['session.driver' => 'array']);
$user = (new App\Models\User)->forceFill(['id' => 0, 'name' => 'Visitor', 'email' => '', 'role' => 'user'])->setRelation('student', null); // no visits in the app, so nothing asks the clinic
Illuminate\Support\Facades\Auth::setUser($user);
echo view('maze', ['user' => $user, 'errors' => new Illuminate\Support\ViewErrorBag])->render();
