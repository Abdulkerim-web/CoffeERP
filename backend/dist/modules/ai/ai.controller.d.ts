import { AiService } from './ai.service';
export declare class AiController {
    private readonly svc;
    constructor(svc: AiService);
    getInsights(): Promise<{
        success: boolean;
        data: {
            insights: any[];
            summary: any;
        };
        message: string;
    }>;
    chat(message: string, history: Array<{
        role: string;
        content: string;
    }>, userId: string): Promise<{
        success: boolean;
        data: null;
        message: string;
    } | {
        success: boolean;
        data: {
            reply: string;
            sources: string[];
        };
        message: string;
    }>;
}
