<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Invoice extends Model
{
    protected $fillable = ['student_id', 'total', 'status', 'type', 'date'];

    protected $casts = ['total' => 'float', 'date' => 'datetime'];

    public function items() { return $this->hasMany(InvoiceItem::class); }
    public function student() { return $this->belongsTo(User::class, 'student_id'); }
}
