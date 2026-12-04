<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    public function definition(): array
    {
        return [
            'username' => fake()->unique()->userName(),
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => 'Pass1234', // hashed by the model cast
        ];
    }

    /** Usage in tests: User::factory()->role('admin')->create() */
    public function role(string $role): static
    {
        return $this->afterCreating(fn (User $user) => $user->forceFill(['role' => $role])->save());
    }
}
