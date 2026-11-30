import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';

describe('AiService provider priority (Groq/Grok default -> Gemini fallback -> local)', () => {
  const mockPrisma: any = {
    customerReceivable: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: 250000 } }),
      count: jest.fn().mockResolvedValue(2),
    },
    order: {
      count: jest.fn().mockResolvedValue(4),
      findMany: jest.fn().mockResolvedValue([]),
    },
    inventoryLot: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { availableWeightKg: 4200 } }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    user: { count: jest.fn().mockResolvedValue(12) },
    approval: { count: jest.fn().mockResolvedValue(1) },
    machine: { count: jest.fn().mockResolvedValue(0) },
  };

  function makeConfig(values: Record<string, string>): ConfigService {
    return {
      get: jest.fn((key: string, def = '') => values[key] ?? def),
    } as unknown as ConfigService;
  }

  it('uses Groq as primary provider before Gemini', async () => {
    const svc = new AiService(
      mockPrisma,
      makeConfig({
        GROQ_API_KEY: 'test-groq-placeholder-key-0001',
        GROQ_KEY_NAME: 'flavorcoffe',
        GROQ_MODEL: 'openai/gpt-oss-20b',
        GEMINI_API_KEY: 'test-gemini-placeholder-key-0001',
      }),
    );

    const postSpy = jest.spyOn(svc as any, 'postJsonHttps').mockResolvedValue({
      statusCode: 200,
      body: JSON.stringify({
        choices: [{ message: { content: 'Orders look strong today! Check approvals?' } }],
      }),
    });

    const result = await svc.chat('How are orders?', 'u1', []);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy.mock.calls[0][0]).toBe('api.groq.com');
    expect(result.sources[0]).toBe('Groq AI (flavorcoffe)');
    expect(result.reply).toContain('Orders look strong');
  });

  it('falls back to Google Gemini when Groq fails', async () => {
    const svc = new AiService(
      mockPrisma,
      makeConfig({
        GROQ_API_KEY: 'test-groq-placeholder-key-0001',
        GROQ_MODEL: 'openai/gpt-oss-20b',
        GEMINI_API_KEY: 'test-gemini-placeholder-key-0001',
        GEMINI_MODEL: 'gemini-2.5-flash',
      }),
    );

    const postSpy = jest.spyOn(svc as any, 'postJsonHttps').mockImplementation(async (...args: unknown[]) => {
      const host = args[0] as string;
      if (host === 'api.groq.com') {
        return { statusCode: 429, body: 'rate limit' };
      }
      if (host === 'generativelanguage.googleapis.com') {
        return {
          statusCode: 200,
          body: JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'Gemini fallback response ready!' }] } }],
          }),
        };
      }
      return null;
    });

    const result = await svc.chat('Stock summary', 'u1', []);
    expect(result.sources[0]).toBe('Google Gemini AI');
    expect(result.reply).toContain('Gemini fallback');
    expect(postSpy.mock.calls.some((c) => c[0] === 'generativelanguage.googleapis.com')).toBe(true);
  });

  it('falls back to live ERP conversational reply when no AI keys respond', async () => {
    const svc = new AiService(mockPrisma, makeConfig({}));
    const result = await svc.chat('inventory status', 'u1', []);
    expect(result.sources).toEqual(['Coffee ERP Live Data']);
    expect(result.reply).toContain('4200');
  });
});

