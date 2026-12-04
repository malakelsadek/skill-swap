<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory;

    // `role` is deliberately not fillable: nobody can make themselves admin through a request.
    protected $fillable = [
        'username', 'name', 'email', 'password', 'picture',
        'card_holder', 'card_last4', 'card_expiry', 'theme', 'favorite_categories', 'sound',
    ];

    protected $hidden = ['password'];

    // Mirror the column defaults so a freshly created user serialises completely.
    protected $attributes = ['role' => 'student', 'theme' => 'light', 'sound' => true];

    protected function casts(): array
    {
        return ['password' => 'hashed', 'favorite_categories' => 'array', 'sound' => 'boolean'];
    }

    /** The shape the Angular `User` model expects. Never includes the password. */
    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'username' => $this->username,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'picture' => $this->picture ?? '',
            'card' => ['holder' => $this->card_holder, 'last4' => $this->card_last4, 'expiry' => $this->card_expiry],
            'preferences' => [
                'theme' => $this->theme,
                'favoriteCategories' => $this->favorite_categories ?? [],
                'sound' => $this->sound,
            ],
        ];
    }
}
