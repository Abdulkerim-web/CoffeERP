import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import * as cookieParser from 'cookie-parser';
import * as fs from 'fs';
import { join } from 'path';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
    logger: ['error', 'warn', 'log'],
  });
  // Respect X-Forwarded-* headers behind cloud load balancers / reverse proxies (Render, Railway, Vercel)
  app.set('trust proxy', 1);

  const uploadsDir = join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/api/uploads/' });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 3000);
  const frontendUrlRaw = configService.get<string>('FRONTEND_URL', 'http://localhost:5173');
  const configuredOrigins = frontendUrlRaw
    .split(',')
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);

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
  const isDev = configService.get<string>('NODE_ENV', 'development') !== 'production';
  const staticOrigins = Array.from(
    new Set([
      ...configuredOrigins,
      'http://localhost:5173',
      'http://localhost:5174',
      'http://localhost:5175',
      'http://localhost:3001',
      'http://localhost:8081',
      'http://localhost:8082',
    ]),
  );
  const devLanOriginRegex =
    /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/;

  app.enableCors({
    origin: isDev
      ? (origin, callback) => {
          if (!origin || staticOrigins.includes(origin) || devLanOriginRegex.test(origin)) {
            callback(null, true);
          } else {
            callback(new Error(`CORS blocked origin: ${origin}`), false);
          }
        }
      : staticOrigins,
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

  // ── Cloud Health Check Endpoint ──────────────────────────
  const httpAdapter = app.getHttpAdapter().getInstance();
  httpAdapter.get('/api/v1/health', (_req: unknown, res: { status: (code: number) => { json: (body: unknown) => void } }) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'flavor-coffee-erp-backend',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      },
      message: 'Healthy',
    });
  });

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
