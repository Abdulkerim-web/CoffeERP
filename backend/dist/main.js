"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const config_1 = require("@nestjs/config");
const cookieParser = require("cookie-parser");
const fs = require("fs");
const path_1 = require("path");
const helmet_1 = require("helmet");
const app_module_1 = require("./app.module");
const http_exception_filter_1 = require("./common/filters/http-exception.filter");
const response_interceptor_1 = require("./common/interceptors/response.interceptor");
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, {
        rawBody: true,
        logger: ['error', 'warn', 'log'],
    });
    app.set('trust proxy', 1);
    const uploadsDir = (0, path_1.join)(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir))
        fs.mkdirSync(uploadsDir, { recursive: true });
    app.useStaticAssets(uploadsDir, { prefix: '/api/uploads/' });
    const configService = app.get(config_1.ConfigService);
    const port = configService.get('PORT', 3000);
    const frontendUrlRaw = configService.get('FRONTEND_URL', 'http://localhost:5173');
    const configuredOrigins = frontendUrlRaw
        .split(',')
        .map((u) => u.trim().replace(/\/+$/, ''))
        .filter(Boolean);
    app.use((0, helmet_1.default)({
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
    app.use(cookieParser());
    const isDev = configService.get('NODE_ENV', 'development') !== 'production';
    const staticOrigins = Array.from(new Set([
        ...configuredOrigins,
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:5175',
        'http://localhost:3001',
        'http://localhost:8081',
        'http://localhost:8082',
    ]));
    const devLanOriginRegex = /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/;
    app.enableCors({
        origin: isDev
            ? (origin, callback) => {
                if (!origin || staticOrigins.includes(origin) || devLanOriginRegex.test(origin)) {
                    callback(null, true);
                }
                else {
                    callback(new Error(`CORS blocked origin: ${origin}`), false);
                }
            }
            : staticOrigins,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    });
    app.setGlobalPrefix('api');
    app.enableVersioning({
        type: common_1.VersioningType.URI,
        defaultVersion: '1',
    });
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
    }));
    app.useGlobalFilters(new http_exception_filter_1.HttpExceptionFilter());
    app.useGlobalInterceptors(new response_interceptor_1.ResponseInterceptor());
    const httpAdapter = app.getHttpAdapter().getInstance();
    httpAdapter.get('/api/v1/health', (_req, res) => {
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
    if (configService.get('NODE_ENV') !== 'production') {
        const config = new swagger_1.DocumentBuilder()
            .setTitle('Coffee Roasting ERP API')
            .setDescription('Complete ERP system for coffee roasting enterprises')
            .setVersion('1.0')
            .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'JWT-auth')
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
        const document = swagger_1.SwaggerModule.createDocument(app, config);
        swagger_1.SwaggerModule.setup('api/docs', app, document, {
            swaggerOptions: { persistAuthorization: true },
        });
    }
    await app.listen(port);
    console.log(`🚀 Coffee ERP API running on: http://localhost:${port}/api/v1`);
    console.log(`📚 Swagger docs: http://localhost:${port}/api/docs`);
}
void bootstrap();
//# sourceMappingURL=main.js.map