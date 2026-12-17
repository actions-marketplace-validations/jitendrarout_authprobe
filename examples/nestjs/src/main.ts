import 'reflect-metadata';
import { Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ItemsController, JwtGuard } from './items.controller';

@Module({ controllers: [ItemsController], providers: [JwtGuard] })
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalPipes(new ValidationPipe());
  app.enableCors({ origin: true, credentials: true }); // BUG (deliberate): reflects any Origin with credentials
  await app.listen(Number(process.env.PORT || 18107), '127.0.0.1');
}
bootstrap();
