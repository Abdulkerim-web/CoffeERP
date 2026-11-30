"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var PrismaService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrismaService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
function buildPooledDatabaseUrl(rawUrl) {
    if (!rawUrl)
        return rawUrl;
    try {
        const u = new URL(rawUrl);
        if (!u.searchParams.has('connection_limit'))
            u.searchParams.set('connection_limit', '15');
        if (!u.searchParams.has('pool_timeout'))
            u.searchParams.set('pool_timeout', '30');
        if (!u.searchParams.has('connect_timeout'))
            u.searchParams.set('connect_timeout', '15');
        return u.toString();
    }
    catch {
        return rawUrl;
    }
}
let PrismaService = PrismaService_1 = class PrismaService extends client_1.PrismaClient {
    constructor() {
        super({
            log: [
                { emit: 'event', level: 'query' },
                { emit: 'stdout', level: 'error' },
                { emit: 'stdout', level: 'warn' },
            ],
            datasources: {
                db: {
                    url: buildPooledDatabaseUrl(process.env.DATABASE_URL),
                },
            },
        });
        this.logger = new common_1.Logger(PrismaService_1.name);
    }
    async withRetry(operation, label = 'DB operation', maxAttempts = 3) {
        let lastError;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                return await operation();
            }
            catch (err) {
                lastError = err;
                const msg = String(err?.message || '');
                const code = String(err?.code || '');
                const isTransient = code === 'P1001' ||
                    code === 'P1017' ||
                    code === 'P2024' ||
                    msg.includes('10054') ||
                    msg.includes('ConnectionReset') ||
                    msg.includes('ECONNRESET') ||
                    msg.includes("Can't reach database server");
                if (!isTransient || attempt === maxAttempts) {
                    this.logger.error(`${label} failed (attempt ${attempt}/${maxAttempts}): ${msg}`);
                    throw err;
                }
                this.logger.warn(`${label} transient DB error (${code || 'socket'}), retrying (${attempt}/${maxAttempts})...`);
                await new Promise((r) => setTimeout(r, attempt * 350));
            }
        }
        throw lastError;
    }
    async onModuleInit() {
        let retries = 5;
        let lastError = null;
        while (retries > 0) {
            try {
                this.logger.log(`Attempting database connection (${6 - retries}/5)...`);
                await this.$connect();
                this.logger.log('✅ Database connected successfully');
                return;
            }
            catch (error) {
                lastError = error;
                retries--;
                if (retries > 0) {
                    this.logger.warn(`Database connection failed. Retrying in 3 seconds... (${retries} attempts left)`);
                    await new Promise((resolve) => setTimeout(resolve, 3000));
                }
            }
        }
        this.logger.error('❌ Failed to connect to database after 5 attempts');
        throw lastError;
    }
    async onModuleDestroy() {
        await this.$disconnect();
        this.logger.log('Database disconnected');
    }
    async cleanDatabase() {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('cleanDatabase() is not allowed in production');
        }
        const tablenames = await this.$queryRaw `
      SELECT tablename FROM pg_tables WHERE schemaname='public'
    `;
        for (const { tablename } of tablenames) {
            await this.$executeRawUnsafe(`TRUNCATE TABLE "${tablename}" CASCADE;`);
        }
    }
};
exports.PrismaService = PrismaService;
exports.PrismaService = PrismaService = PrismaService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], PrismaService);
//# sourceMappingURL=prisma.service.js.map