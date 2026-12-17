<?php
class Ctl {
  #[Route('/sym/list', methods: ['GET'])]
  public function list() {}
  #[Route('/sym/save', methods: ['POST', 'PUT'])]
  public function save() {}
}
