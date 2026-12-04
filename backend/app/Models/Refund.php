<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Refund extends Model
{
    public $timestamps = false;

    protected $fillable = ['invoice_id', 'student_id', 'reason', 'status', 'date'];

    protected $casts = ['date' => 'datetime'];

    public function invoice() { return $this->belongsTo(Invoice::class); }
}
