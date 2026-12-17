import { Body, CanActivate, Controller, Delete, ExecutionContext, ForbiddenException, Get, Injectable, Param, Post, Put, SetMetadata, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, MinLength } from 'class-validator';
import { createHmac } from 'node:crypto';

const SECRET = process.env.JWT_SECRET || 'authprobe-demo-secret';
const ALLOWED = ['web-app', 'mobile-app'];

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest(); const res = ctx.switchToHttp().getResponse();
    const deny = (e: Error) => { res.set('WWW-Authenticate', 'Bearer'); throw e; };
    const [h, p, s] = String(req.headers.authorization || '').replace(/^Bearer /, '').split('.');
    if (!s || createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url') !== s) return deny(new UnauthorizedException('invalid token'));
    const c = JSON.parse(Buffer.from(p, 'base64url').toString());
    if (c.exp && c.exp < Date.now() / 1000) return deny(new UnauthorizedException('expired'));
    if (!ALLOWED.includes(c.client_id)) throw new ForbiddenException('client not allowed');
    const scope = this.reflector.get<string>('scope', ctx.getHandler());
    if (scope && !String(c.scope || '').split(' ').includes(scope)) throw new ForbiddenException('forbidden');
    return true;
  }
}
export const Scope = (s: string) => SetMetadata('scope', s);

export class CreateItemDto {
  @IsString() @IsNotEmpty() @MinLength(3) name: string;
  @IsNumber() @IsPositive() price: number;
  @IsOptional() @IsString() sku?: string;
}

@Controller('api')
export class ItemsController {
  @Get('public/health') health() { return { ok: true }; }
  @Get('items/:id') @UseGuards(JwtGuard) findOne(@Param('id') id: string) { return { id, name: 'widget' }; }
  @Post('items') @UseGuards(JwtGuard) create(@Body() dto: CreateItemDto) { return { id: 1, ...dto }; }
  @Put('items/:id') @UseGuards(JwtGuard) update(@Param('id') id: string, @Body() dto: CreateItemDto) { return { id, ...dto }; }
  @Delete('items/:id') @UseGuards(JwtGuard) @Scope('admin') remove(@Param('id') id: string) { return { deleted: id }; }
  @Get('admin/stats') @UseGuards(JwtGuard) @Scope('admin') stats() { return { users: 42 }; }
  @Get('shadow') shadow() { return { debug: 'internal data' }; } // BUG (deliberate): no guard
}
