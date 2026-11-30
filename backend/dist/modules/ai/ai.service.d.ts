import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
interface ChatTurn {
    role: string;
    content: string;
}
interface JsonPostResponse {
    statusCode: number;
    body: string;
}
export declare class AiService {
    private readonly prisma;
    private readonly config;
    private readonly groqApiKey;
    private readonly groqModel;
    private readonly groqKeyName;
    private readonly geminiApiKey;
    private readonly geminiModel;
    private readonly cohereApiKey;
    private readonly cohereModel;
    constructor(prisma: PrismaService, config: ConfigService);
    getInsights(): Promise<{
        insights: any[];
        summary: any;
    }>;
    chat(message: string, _userId: string, history: ChatTurn[]): Promise<{
        reply: string;
        sources: string[];
    }>;
    private buildSystemPrompt;
    private callGroqOrGrok;
    private callGemini;
    private callCohere;
    protected postJsonHttps(hostname: string, path: string, payload: string, extraHeaders?: Record<string, string>): Promise<JsonPostResponse | null>;
    private buildConversationalReply;
    private expandTopic;
    private detectTopic;
    private buildContext;
}
export {};
