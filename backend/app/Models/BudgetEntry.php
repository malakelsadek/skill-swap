<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BudgetEntry extends Model
{
    protected $fillable = ['department', 'type', 'amount', 'date', 'note'];

    protected $casts = ['amount' => 'float', 'date' => 'date:Y-m-d'];
}
