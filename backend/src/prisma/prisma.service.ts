import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

function buildPooledDatabaseUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return rawUrl;
  try {
    const u = new URL(rawUrl);
    if (!u.searchParams.has('connection_limit')) u.searchParams.set('connection_limit', '15');
    if (!u.searchParams.has('pool_timeout')) u.searchParams.set('pool_timeout', '30');
    if (!u.searchParams.has('connect_timeout')) u.searchParams.set('connect_timeout', '15');
    return u.toString();
  } catch {
    return rawUrl;
  }
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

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
  }

  async withRetry<T>(
    operation: () => Promise<T>,
    label = 'DB operation',
    maxAttempts = 3,
  ): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || '');
        const code = String(err?.code || '');
        const isTransient =
          code === 'P1001' ||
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

  async onModuleInit(): Promise<void> {
    let retries = 5;
    let lastError: Error | null = null;

    while (retries > 0) {
      try {
        this.logger.log(`Attempting database connection (${6 - retries}/5)...`);
        await this.$connect();
        this.logger.log('✅ Database connected successfully');
        return;
      } catch (error) {
        lastError = error as Error;
        retries--;
        if (retries > 0) {
          this.logger.warn(
            `Database connection failed. Retrying in 3 seconds... (${retries} attempts left)`,
          );
          await new Promise((resolve) => setTimeout(resolve, 3000));
        }
      }
    }

    this.logger.error('❌ Failed to connect to database after 5 attempts');
    throw lastError;
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }

  async cleanDatabase(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('cleanDatabase() is not allowed in production');
    }
    // For testing only
    const tablenames = await this.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables WHERE schemaname='public'
    `;
    for (const { tablename } of tablenames) {
      await this.$executeRawUnsafe(`TRUNCATE TABLE "${tablename}" CASCADE;`);
    }
  }
}
