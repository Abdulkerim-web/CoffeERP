import { PrismaService } from '../../prisma/prisma.service';
export declare class NotificationEscalationService {
    private readonly prisma;
    private readonly logger;
    private isRunning;
    constructor(prisma: PrismaService);
    handleHourlyEscalations(): Promise<void>;
    runEscalationSweep(now?: Date): Promise<{
        emitted: number;
    }>;
}
