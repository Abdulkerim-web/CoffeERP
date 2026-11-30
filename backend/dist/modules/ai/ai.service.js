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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../prisma/prisma.service");
const https = require("https");
let AiService = class AiService {
    constructor(prisma, config) {
        this.prisma = prisma;
        this.config = config;
        this.groqApiKey =
            this.config.get('GROQ_API_KEY', '') ||
                this.config.get('GROK_API_KEY', '');
        this.groqModel =
            this.config.get('GROQ_MODEL', '') ||
                this.config.get('GROK_MODEL', '') ||
                'openai/gpt-oss-20b';
        this.groqKeyName = this.config.get('GROQ_KEY_NAME', 'flavorcoffe');
        this.geminiApiKey = this.config.get('GEMINI_API_KEY', '');
        this.geminiModel = this.config.get('GEMINI_MODEL', 'gemini-2.5-flash');
        this.cohereApiKey = this.config.get('COHERE_API_KEY', '');
        this.cohereModel = this.config.get('COHERE_MODEL', 'command-r-plus');
    }
    async getInsights() {
        const ctx = await this.buildContext();
        const { kpis } = ctx;
        return {
            insights: [
                {
                    title: 'Revenue This Month',
                    value: `ETB ${(kpis.monthlyRevenue ?? 0).toLocaleString()}`,
                    trend: kpis.monthlyRevenue > 500000 ? 'up' : 'neutral',
                    icon: '💰',
                },
                {
                    title: 'Active Orders',
                    value: String(kpis.activeOrders),
                    trend: kpis.activeOrders > 10 ? 'up' : 'neutral',
                    icon: '📋',
                },
                {
                    title: 'Total Stock',
                    value: `${(kpis.totalStockKg ?? 0).toFixed(0)} kg`,
                    trend: kpis.totalStockKg > 5000 ? 'up' : 'down',
                    icon: '📦',
                },
                {
                    title: 'Pending Approvals',
                    value: String(kpis.pendingApprovals),
                    trend: kpis.pendingApprovals > 0 ? 'warning' : 'up',
                    icon: '✅',
                },
            ],
            summary: kpis,
        };
    }
    async chat(message, _userId, history) {
        const context = await this.buildContext();
        const systemPrompt = this.buildSystemPrompt(context);
        if (this.groqApiKey && this.groqApiKey.trim().length > 10) {
            const groqReply = await this.callGroqOrGrok(message, systemPrompt, history);
            if (groqReply) {
                const providerLabel = this.groqApiKey.trim().startsWith('xai-')
                    ? 'xAI Grok AI'
                    : `Groq AI (${this.groqKeyName || 'flavorcoffe'})`;
                return { reply: groqReply, sources: [providerLabel, 'Coffee ERP Live Data'] };
            }
        }
        if (this.geminiApiKey && this.geminiApiKey.trim().length > 10) {
            const geminiReply = await this.callGemini(message, systemPrompt, history);
            if (geminiReply) {
                return { reply: geminiReply, sources: ['Google Gemini AI', 'Coffee ERP Live Data'] };
            }
        }
        if (this.cohereApiKey && this.cohereApiKey.trim().length > 10) {
            const cohereReply = await this.callCohere(message, systemPrompt, history);
            if (cohereReply) {
                return { reply: cohereReply, sources: ['Cohere AI', 'Coffee ERP Live Data'] };
            }
        }
        return {
            reply: this.buildConversationalReply(message.toLowerCase(), context, history),
            sources: ['Coffee ERP Live Data'],
        };
    }
    buildSystemPrompt(context) {
        const { kpis } = context;
        return `You are Brew — the friendly, conversational AI assistant for Design Flavor Coffee ERP in Ethiopia.

LIVE BUSINESS DATA:
- Monthly Revenue: ETB ${(kpis.monthlyRevenue ?? 0).toLocaleString()}
- Active Orders: ${kpis.activeOrders} | Weekly new orders: ${kpis.weeklyOrders}
- Total Inventory: ${(kpis.totalStockKg ?? 0).toFixed(0)} kg
- Active Employees: ${kpis.activeEmployees}
- Pending Approvals: ${kpis.pendingApprovals}
- Overdue Payments: ${kpis.overduePayments} customers
- Machines in Maintenance: ${kpis.machinesInMaintenance}

PERSONALITY & STYLE:
- Be conversational, warm and brief — like a knowledgeable colleague, not a report generator
- Ask ONE short follow-up question at the end of your reply to keep the conversation going
- Use emojis sparingly (1-2 per reply max)
- Keep replies to 2-4 sentences unless the user asks for details
- Reference live data naturally in conversation
- Never dump a list of bullet points unless explicitly asked
- Always end with a natural follow-up question related to what they just asked`;
    }
    async callGroqOrGrok(message, systemPrompt, history) {
        const key = this.groqApiKey.trim();
        const isXai = key.startsWith('xai-');
        const hostname = isXai ? 'api.x.ai' : 'api.groq.com';
        const path = isXai ? '/v1/chat/completions' : '/openai/v1/chat/completions';
        const messages = [
            { role: 'system', content: systemPrompt },
            ...history.slice(-8).map((h) => ({
                role: h.role === 'assistant' ? 'assistant' : 'user',
                content: String(h.content || '').slice(0, 600),
            })),
            { role: 'user', content: message },
        ];
        const candidateModels = isXai
            ? [this.groqModel === 'openai/gpt-oss-20b' ? 'grok-3-mini' : this.groqModel]
            : Array.from(new Set([this.groqModel, 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']));
        for (const model of candidateModels) {
            const payload = JSON.stringify({
                model,
                messages,
                temperature: 0.5,
                max_tokens: 700,
            });
            const res = await this.postJsonHttps(hostname, path, payload, {
                Authorization: `Bearer ${key}`,
            });
            if (!res || res.statusCode !== 200)
                continue;
            try {
                const parsed = JSON.parse(res.body);
                const text = parsed?.choices?.[0]?.message?.content;
                if (typeof text === 'string' && text.trim().length > 5) {
                    return text.trim();
                }
            }
            catch {
                continue;
            }
        }
        return null;
    }
    async callGemini(message, systemPrompt, history) {
        const key = this.geminiApiKey.trim();
        const candidateModels = Array.from(new Set([this.geminiModel, 'gemini-2.5-flash', 'gemini-2.0-flash']));
        const contents = [
            ...history.slice(-8).map((h) => ({
                role: h.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: String(h.content || '').slice(0, 600) }],
            })),
            { role: 'user', parts: [{ text: message }] },
        ];
        const payload = JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
                temperature: 0.5,
                maxOutputTokens: 500,
            },
        });
        for (const model of candidateModels) {
            const path = `/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
            const res = await this.postJsonHttps('generativelanguage.googleapis.com', path, payload);
            if (!res || res.statusCode !== 200)
                continue;
            try {
                const parsed = JSON.parse(res.body);
                const parts = parsed?.candidates?.[0]?.content?.parts;
                const text = Array.isArray(parts)
                    ? parts.map((p) => p?.text ?? '').join('').trim()
                    : '';
                if (text.length > 5) {
                    return text;
                }
            }
            catch {
                continue;
            }
        }
        return null;
    }
    async callCohere(message, systemPrompt, history) {
        const chatHistory = history.slice(-8).map((h) => ({
            role: h.role === 'assistant' ? 'CHATBOT' : 'USER',
            message: String(h.content || '').slice(0, 500),
        }));
        const payload = JSON.stringify({
            model: this.cohereModel,
            message,
            preamble: systemPrompt,
            chat_history: chatHistory,
            temperature: 0.5,
            max_tokens: 300,
            connectors: [],
        });
        const res = await this.postJsonHttps('api.cohere.ai', '/v1/chat', payload, {
            Authorization: `Bearer ${this.cohereApiKey.trim()}`,
        });
        if (!res || res.statusCode !== 200)
            return null;
        try {
            const parsed = JSON.parse(res.body);
            const text = parsed?.text ?? parsed?.message?.content?.[0]?.text ?? null;
            return typeof text === 'string' && text.trim().length > 10 ? text.trim() : null;
        }
        catch {
            return null;
        }
    }
    postJsonHttps(hostname, path, payload, extraHeaders = {}) {
        return new Promise((resolve) => {
            const req = https.request({
                hostname,
                path,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(payload),
                    ...extraHeaders,
                },
                timeout: 15000,
            }, (res) => {
                let data = '';
                res.on('data', (chunk) => {
                    data += chunk;
                });
                res.on('end', () => {
                    resolve({ statusCode: res.statusCode ?? 0, body: data });
                });
            });
            req.on('error', () => resolve(null));
            req.on('timeout', () => {
                req.destroy();
                resolve(null);
            });
            req.write(payload);
            req.end();
        });
    }
    buildConversationalReply(msg, ctx, history) {
        const { kpis, inventory, recentOrders } = ctx;
        const lastUserMsg = history
            .filter((h) => h.role === 'user')
            .slice(-2)
            .map((h) => h.content.toLowerCase())
            .join(' ');
        const isFollowUp = history.length > 2;
        const prevTopic = this.detectTopic(lastUserMsg);
        const curTopic = this.detectTopic(msg);
        const topic = curTopic !== 'unknown' ? curTopic : prevTopic;
        if (isFollowUp &&
            (msg.includes('yes') || msg === 'y' || msg.includes('sure') || msg.includes('please') || msg.includes('ok'))) {
            return this.expandTopic(prevTopic, kpis, inventory, recentOrders);
        }
        if (isFollowUp && (msg.includes('no') || msg === 'n' || msg.includes('not now') || msg.includes('never mind'))) {
            return `No problem! 😊 Is there something else about the business you'd like to check on?`;
        }
        switch (topic) {
            case 'greeting':
                return `Hey there! 👋 I'm Brew, your ERP assistant. Right now we have **${kpis.activeOrders} active orders** and **${(kpis.totalStockKg ?? 0).toFixed(0)} kg** in stock. What would you like to look into today — operations, finance, or something specific?`;
            case 'inventory': {
                const topLot = inventory[0];
                const originName = topLot?.coffee_origins?.name ?? topLot?.origin?.name ?? 'Unknown';
                return `We currently have **${(kpis.totalStockKg ?? 0).toFixed(0)} kg** total inventory. ${topLot ? `The largest lot is **${originName}** at ${topLot.availableWeightKg.toFixed(0)} kg.` : ''} ${kpis.totalStockKg < 3000 ? `Stock is running a bit low — might be worth placing a procurement order soon.` : `Levels look healthy.`} Want me to break it down by origin or check specific lots?`;
            }
            case 'orders': {
                const recent = recentOrders[0];
                const custName = recent?.customers?.name ?? recent?.customer?.name ?? 'a customer';
                return `We have **${kpis.activeOrders} active orders** in the pipeline right now, with **${kpis.weeklyOrders}** new ones this week. ${recent ? `The most recent is from **${custName}** (${recent.status}).` : ''} Would you like to see which orders are urgent or check revenue from these?`;
            }
            case 'finance':
                return `This month we've brought in **ETB ${(kpis.monthlyRevenue ?? 0).toLocaleString()}** in revenue. ${kpis.overduePayments > 0 ? `We have **${kpis.overduePayments}** overdue invoices that need following up.` : `All invoices are current — no overdue payments. ✅`} Want me to pull up the AR aging breakdown or expense summary?`;
            case 'machines':
                return `${kpis.machinesInMaintenance > 0 ? `⚠️ **${kpis.machinesInMaintenance}** machine(s) are currently in maintenance, which could affect production capacity.` : `All machines are operational right now.`} Would you like to check which machines are affected or look at the production schedule?`;
            case 'hr':
                return `We have **${kpis.activeEmployees}** active employees on the roster. ${kpis.pendingApprovals > 0 ? `There are **${kpis.pendingApprovals}** pending approvals — some might be leave requests.` : `No pending leave requests right now.`} Would you like to check attendance records, run payroll, or review leave applications?`;
            case 'approvals':
                return `${kpis.pendingApprovals > 0 ? `There are **${kpis.pendingApprovals}** items waiting for your approval right now — these could be expenses, leave requests, or procurement orders.` : `Your approvals queue is clear — nothing pending! ✅`} Would you like to go through the pending approvals or check a specific category?`;
            case 'quality':
                return `Quality control runs at two stages — **green coffee inspection** (defects, moisture, grading) and **cupping sessions** (SCA scoring). ${kpis.activeOrders > 0 ? `With ${kpis.activeOrders} active orders, maintaining quality standards is key right now.` : ''} Would you like to log a new inspection, review recent cupping scores, or check rejected lots?`;
            case 'yield':
                return `Yield loss happens across three production stages — processing (target ≥85%), roasting (expect 15–20% loss), and packaging (target ≥97%). These feed directly into your profitability. Want me to show you which stage is performing below target, or pull up the monthly trend?`;
            case 'delivery':
                return `Delivery is managed through dispatch records linked to confirmed orders. With **${kpis.activeOrders} active orders**, some may be ready to ship. Want to see which orders are packed and ready for dispatch, or check a specific shipment status?`;
            case 'summary':
                return `Here's the quick picture: **${kpis.activeOrders}** active orders, **${(kpis.totalStockKg ?? 0).toFixed(0)} kg** stock, **ETB ${(kpis.monthlyRevenue ?? 0).toLocaleString()}** monthly revenue, and **${kpis.pendingApprovals}** pending approval(s). ${kpis.pendingApprovals > 0 || kpis.overduePayments > 0 ? `⚠️ There are some items that need attention.` : `Everything looks on track! ✅`} Which area would you like to dig into more?`;
            case 'help':
                return `I can help you with almost anything in the ERP — just ask naturally! For example:\n*"How are our orders this week?"* · *"Any stock issues?"* · *"Check approvals"* · *"Financial overview"* · *"Machine status"* · *"Yield report"*\n\nWhat would you like to know?`;
            default:
                return `I'm not sure I fully caught that — could you rephrase? You can ask me about **orders, inventory, finance, machines, HR, approvals, quality, yield loss, or deliveries**. What's on your mind?`;
        }
    }
    expandTopic(topic, kpis, inventory, recentOrders) {
        switch (topic) {
            case 'inventory': {
                const topLots = inventory
                    .slice(0, 4)
                    .map((l) => `${l.coffee_origins?.name ?? l.origin?.name ?? 'Unknown'}: ${l.availableWeightKg.toFixed(0)} kg (${l.type})`)
                    .join(', ');
                return `Here's the breakdown: **${topLots || 'No active lots found'}**. Total: ${(kpis.totalStockKg ?? 0).toFixed(0)} kg. Want to place a procurement order or check quality status for any of these?`;
            }
            case 'orders': {
                const orderList = recentOrders
                    .slice(0, 4)
                    .map((o) => `**${o.orderNo}** — ${o.customers?.name ?? o.customer?.name ?? 'Customer'} (${o.status})`)
                    .join(', ');
                return `Recent orders: ${orderList || 'None yet'}. Would you like to confirm any pending orders or check delivery status?`;
            }
            case 'finance':
                return `Overdue receivables: **${kpis.overduePayments}** customers. I'd recommend checking the AR Aging report in the Payments module to prioritize follow-ups. Want me to summarize the expense breakdown instead?`;
            case 'approvals':
                return `The pending approvals likely include expense claims, leave requests, or procurement orders. Head to the **Approvals** section in the sidebar to action them. Want to know which category has the most pending items?`;
            default:
                return `Here are the full details — active orders: **${kpis.activeOrders}**, stock: **${(kpis.totalStockKg ?? 0).toFixed(0)} kg**, revenue: **ETB ${(kpis.monthlyRevenue ?? 0).toLocaleString()}**. Anything specific you'd like to drill into?`;
        }
    }
    detectTopic(msg) {
        if (!msg)
            return 'unknown';
        if (msg.match(/\b(hi|hello|hey|good morning|good afternoon|greet|start|begin)\b/))
            return 'greeting';
        if (msg.match(/\b(stock|inventory|lot|kg|coffee|warehouse|storage)\b/))
            return 'inventory';
        if (msg.match(/\b(order|sale|customer|client|revenue|sell|sold)\b/))
            return 'orders';
        if (msg.match(/\b(financ|money|payment|invoice|revenue|overdue|debt|banking|expense|payroll|budget)\b/))
            return 'finance';
        if (msg.match(/\b(machine|equipment|roaster|huller|maintenance|repair|breakdown)\b/))
            return 'machines';
        if (msg.match(/\b(staff|hr|employee|leave|attend|payroll|hire|absent)\b/))
            return 'hr';
        if (msg.match(/\b(approv|pending|review|reject|workflow|sign\s*off)\b/))
            return 'approvals';
        if (msg.match(/\b(quality|inspect|cupping|defect|moisture|sca|score|grade)\b/))
            return 'quality';
        if (msg.match(/\b(yield|loss|wastage|efficiency|processing|roast|batch)\b/))
            return 'yield';
        if (msg.match(/\b(deliver|ship|dispatch|logistics|transport|driver)\b/))
            return 'delivery';
        if (msg.match(/\b(summary|overview|status|today|dashboard|performance|report)\b/))
            return 'summary';
        if (msg.match(/\b(help|what can|how|guide|show me|explain)\b/))
            return 'help';
        return 'unknown';
    }
    async buildContext() {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const [revenue, activeOrders, totalStock, employees, pendingApprovals, overduePayments, machinesInMaintenance, weeklyOrders, recentOrders, inventory,] = await Promise.all([
            this.prisma.customerReceivable.aggregate({
                _sum: { totalAmount: true },
                where: { createdAt: { gte: startOfMonth } },
            }),
            this.prisma.order.count({
                where: { status: { in: ['CONFIRMED', 'IN_PRODUCTION', 'PACKED', 'OUT_FOR_DELIVERY'] } },
            }),
            this.prisma.inventoryLot.aggregate({
                _sum: { availableWeightKg: true },
                where: { isActive: true },
            }),
            this.prisma.user.count({ where: { status: 'ACTIVE' } }),
            this.prisma.approval.count({ where: { status: 'PENDING' } }),
            this.prisma.customerReceivable.count({ where: { status: 'OVERDUE' } }),
            this.prisma.machine.count({ where: { status: 'MAINTENANCE' } }),
            this.prisma.order.count({ where: { createdAt: { gte: weekAgo } } }),
            this.prisma.order.findMany({
                take: 5,
                orderBy: { createdAt: 'desc' },
                include: { customers: { select: { name: true } } },
            }),
            this.prisma.inventoryLot.findMany({
                where: { isActive: true },
                include: { coffee_origins: true },
                take: 10,
                orderBy: { availableWeightKg: 'desc' },
            }),
        ]);
        return {
            kpis: {
                monthlyRevenue: revenue._sum.totalAmount ?? 0,
                activeOrders,
                totalStockKg: totalStock._sum.availableWeightKg ?? 0,
                activeEmployees: employees,
                pendingApprovals,
                overduePayments,
                machinesInMaintenance,
                weeklyOrders,
            },
            recentOrders,
            inventory,
        };
    }
};
exports.AiService = AiService;
exports.AiService = AiService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], AiService);
//# sourceMappingURL=ai.service.js.map