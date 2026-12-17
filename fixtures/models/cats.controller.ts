import { IsString, IsInt, IsOptional, IsEmail, Min, IsNotEmpty } from 'class-validator';
@Controller('cats')
export class CatsController {
  @Post()
  create(@Body() dto: CreateCatDto) { return dto; }
}
export class CreateCatDto {
  @IsString() @IsNotEmpty() name: string;
  @IsInt() @Min(1) age: number;
  @IsEmail() owner: string;
  @IsOptional() @IsString() breed?: string;
}
