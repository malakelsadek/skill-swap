<?php

namespace App\Rules;

use Illuminate\Validation\Rule;

/** Validation shared by register and profile update, matching the Angular forms. */
class ProfileRules
{
    private const PICTURE = ['nullable', 'string', 'max:700000', 'regex:#^data:image/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$#'];

    public static function register(): array
    {
        return [
            'username' => ['required', 'string', 'max:50', 'unique:users,username'],
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'regex:/^(?=.*\d).{8,}$/'],
            'picture' => self::PICTURE,
            'cardNumber' => ['required', 'string', 'regex:/^(\d ?){16}$/'],
            'expiry' => ['required', 'regex:#^(0[1-9]|1[0-2])/\d{2}$#'],
        ] + self::preferences();
    }

    public static function update(int $userId): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($userId)],
            'picture' => ['sometimes', ...self::PICTURE],
        ] + self::preferences();
    }

    private static function preferences(): array
    {
        return [
            'preferences' => ['sometimes', 'array'],
            'preferences.theme' => ['sometimes', 'in:light,dark'],
            'preferences.sound' => ['sometimes', 'boolean'],
            'preferences.favoriteCategories' => ['sometimes', 'array'],
            'preferences.favoriteCategories.*' => ['in:Design,Business,Programming'],
        ];
    }

    /** Maps validated request data to user columns. The full card number is dropped here. */
    public static function toColumns(array $data): array
    {
        $columns = array_intersect_key($data, array_flip(['username', 'name', 'email', 'password']));
        if (array_key_exists('picture', $data)) {
            $columns['picture'] = $data['picture'];
        }
        if (isset($data['cardNumber'])) {
            $columns['card_holder'] = $data['name'];
            $columns['card_last4'] = substr(preg_replace('/\D/', '', $data['cardNumber']), -4);
            $columns['card_expiry'] = $data['expiry'];
        }
        foreach (['theme' => 'theme', 'sound' => 'sound', 'favoriteCategories' => 'favorite_categories'] as $key => $column) {
            if (array_key_exists($key, $data['preferences'] ?? [])) {
                $columns[$column] = $data['preferences'][$key];
            }
        }

        return $columns;
    }
}
