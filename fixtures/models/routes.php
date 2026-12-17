<?php
Route::post('/php/posts', [PostController::class, 'store']);
class PostController { public function store(StorePostRequest $request) { } }
class StorePostRequest extends FormRequest {
    public function rules() {
        return [
            'title' => 'required|string|max:255',
            'email' => 'required|email',
            'body' => 'nullable|string',
            'status' => 'required|in:draft,published',
        ];
    }
}
