<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreItemRequest extends FormRequest
{
    public function rules()
    {
        return [
            'name' => 'required|string|min:3|max:50',
            'price' => 'required|numeric|min:1',
            'contact' => 'nullable|email',
            'category' => 'required|in:retail,wholesale',
        ];
    }
}
