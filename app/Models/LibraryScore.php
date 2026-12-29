<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The best that a player did in Educational Horror Mode. One row for every player.
 */
class LibraryScore extends Model
{
    protected $fillable = ['user_id', 'best_score', 'best_books', 'runs', 'wins'];

    protected $attributes = ['best_score' => 0, 'best_books' => 0, 'runs' => 0, 'wins' => 0];

    protected $casts = ['best_score' => 'integer', 'best_books' => 'integer', 'runs' => 'integer', 'wins' => 'integer'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
