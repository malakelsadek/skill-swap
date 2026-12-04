<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    public $timestamps = false;

    protected $fillable = ['invoice_id', 'student_id', 'amount', 'date'];

    protected $casts = ['amount' => 'float', 'date' => 'datetime'];

    public function invoice() { return $this->belongsTo(Invoice::class); }
}
