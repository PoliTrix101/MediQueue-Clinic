<?php

return [

    // Next to the project folder, so that deleting or replacing the project keeps the backups.
    'folder' => env('BACKUP_FOLDER') ?: dirname(base_path()) . DIRECTORY_SEPARATOR . 'MediQueue-Backups',

    // A second place, such as a USB drive or a cloud folder. These copies leave this computer
    // and hold medical records, so they are only made when there is a password to lock them.
    'copy_to' => env('BACKUP_COPY_TO'),
    'password' => env('BACKUP_PASSWORD'),

    // A backup is made while somebody uses MediQueue and the last one is older than this. 0 turns it off.
    'every_hours' => (int) env('BACKUP_EVERY_HOURS', 4),

    // Where mysqldump and mysql are. Empty means that the computer finds them by itself.
    'programs' => env('BACKUP_PROGRAMS') ?: (is_dir('C:/xampp/mysql/bin') ? 'C:/xampp/mysql/bin' : ''),

];
