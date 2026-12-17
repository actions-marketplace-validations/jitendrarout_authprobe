import { Controller, Get, Post, Delete } from '@nestjs/common';
@Controller('cats')
export class CatsController {
  @Get() findAll() {}
  @Get(':id') one() {}
  @Post() create() {}
  @Delete(':id') remove() {}
}
