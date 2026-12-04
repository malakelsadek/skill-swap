<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Staff extends Model
{
    protected $fillable = ['name', 'role', 'base_salary', 'allowances', 'deductions'];

    protected $casts = ['base_salary' => 'float', 'allowances' => 'float', 'deductions' => 'float'];

    protected $table = 'staff';
}
