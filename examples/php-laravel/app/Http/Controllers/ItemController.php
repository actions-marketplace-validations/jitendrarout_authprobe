<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreItemRequest;

class ItemController extends Controller
{
    public function show($id) { return ['id' => $id, 'name' => 'widget']; }
    public function store(StoreItemRequest $request) { return [['id' => 1] + $request->validated(), 201]; }
    public function update(StoreItemRequest $request, $id) { return ['id' => $id] + $request->validated(); }
    public function destroy($id) { return ['deleted' => $id]; }
    public function stats() { return ['users' => 42]; }
    public function shadow() { return ['debug' => 'internal data']; }
}
