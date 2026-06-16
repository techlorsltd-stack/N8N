import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { json } from 'express';
import { AppModule } from './app.module';
import { RAW_BODY_KEY } from './common/raw-body';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService);

  // Webhook signature verification needs the unparsed body. Capture it for all
  // routes; the Telnyx webhook controller reads it off the request.
  app.use(
    json({
      verify: (req: any, _res, buf) => {
        req[RAW_BODY_KEY] = Buffer.from(buf);
      },
    }),
  );

  app.setGlobalPrefix(config.get<string>('apiPrefix') ?? 'api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('SMS Platform API')
    .setDescription('Telnyx-powered SMS campaigns, delivery, inbox and automation')
    .setVersion('0.1.0')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  const port = config.get<number>('port') ?? 3000;
  await app.listen(port);
  new Logger('Bootstrap').log(`SMS Platform listening on :${port} (docs at /docs)`);
}

void bootstrap();
