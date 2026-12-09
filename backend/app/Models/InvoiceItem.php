<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InvoiceItem extends Model
{
    public $timestamps = false;

    protected $fillable = ['invoice_id', 'course_id', 'price'];

    protected $casts = ['price' => 'float'];

    public function course() { return $this->belongsTo(Course::class)->withTrashed(); }
}
