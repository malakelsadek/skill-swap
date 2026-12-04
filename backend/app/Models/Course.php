<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Course extends Model
{
    protected $fillable = ['title', 'category', 'price', 'instructor_id', 'description', 'thumbnail'];

    protected $casts = ['price' => 'float'];

    public function instructor() { return $this->belongsTo(User::class, 'instructor_id'); }
}
