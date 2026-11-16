import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import * as cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 3000);
  const frontendUrl = configService.get<string>('FRONTEND_URL', 'http://localhost:5173');

  // ── Security Headers ──────────────────────────────────────
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        scriptSrc: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));

  // ── Cookie Parser ─────────────────────────────────────────
  app.use(cookieParser());

  // ── CORS ──────────────────────────────────────────────────
  app.enableCors({
    origin: [frontendUrl, 'http://localhost:5173', 'http://localhost:3001'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  // ── API Versioning ────────────────────────────────────────
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // ── Global Pipes ──────────────────────────────────────────
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,          // Strip unknown properties
    forbidNonWhitelisted: true, // Throw on unknown properties
    transform: true,           // Auto-transform types
    transformOptions: { enableImplicitConversion: true },
  }));

  // ── Global Filters ────────────────────────────────────────
  app.useGlobalFilters(new HttpExceptionFilter());

  // ── Global Interceptors ───────────────────────────────────
  app.useGlobalInterceptors(new ResponseInterceptor());

  // ── Swagger API Docs ──────────────────────────────────────
  if (configService.get('NODE_ENV') !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Coffee Roasting ERP API')
      .setDescription('Complete ERP system for coffee roasting enterprises')
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'JWT-auth',
      )
      .addTag('Authentication')
      .addTag('Users')
      .addTag('Suppliers')
      .addTag('Procurement')
      .addTag('Receiving')
      .addTag('Quality')
      .addTag('Processing')
      .addTag('Machines')
      .addTag('Inventory')
      .addTag('Roasting')
      .addTag('Packaging')
      .addTag('Customers')
      .addTag('Orders')
      .addTag('Delivery')
      .addTag('Payments')
      .addTag('Banking')
      .addTag('Expenses')
      .addTag('Payroll')
      .addTag('HR')
      .addTag('Approvals')
      .addTag('Notifications')
      .addTag('Reports')
      .addTag('Audit')
      .addTag('AI Assistant')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  await app.listen(port);
  console.log(`🚀 Coffee ERP API running on: http://localhost:${port}/api/v1`);
  console.log(`📚 Swagger docs: http://localhost:${port}/api/docs`);
}

void bootstrap();
