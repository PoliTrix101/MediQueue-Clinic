<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

// The list inside the notification bell of students, staff and nurses.
class NotificationController extends Controller
{
    public function index(Request $request)
    {
        return view('partials.notification-list', ['user' => $request->user()]);
    }

    // Opening the bell marks everything as read. The list is made first, so new items still stand out in it.
    public function read(Request $request)
    {
        $user = $request->user();
        $unread = $user->unreadNotifications()->pluck('id');
        $list = view('partials.notification-list', ['user' => $user])->render();

        $user->unreadNotifications()->whereKey($unread)->update(['read_at' => now()]);

        return response($list);
    }
}
