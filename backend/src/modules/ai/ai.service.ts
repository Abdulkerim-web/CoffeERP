import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import * as https from 'https';

interface ChatTurn { role: string; content: string; }

@Injectable()
export class AiService {
  private readonly cohereApiKey: string;
  private readonly cohereModel: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.cohereApiKey = this.config.get<string>('COHERE_API_KEY', '');
    this.cohereModel  = this.config.get<string>('COHERE_MODEL', 'command-r-plus');
  }

  /* ─── Insights ─────────────────────────────────────────────── */
  async getInsights(): Promise<{ insights: any[]; summary: any }> {
    const ctx = await this.buildContext();
    const { kpis } = ctx;
    return {
      insights: [
        { title: 'Revenue This Month', value: `ETB ${(kpis.monthlyRevenue ?? 0).toLocaleString()}`, trend: kpis.monthlyRevenue > 500000 ? 'up' : 'neutral', icon: '💰' },
        { title: 'Active Orders',      value: String(kpis.activeOrders),                             trend: kpis.activeOrders > 10 ? 'up' : 'neutral',     icon: '📋' },
        { title: 'Total Stock',        value: `${(kpis.totalStockKg ?? 0).toFixed(0)} kg`,           trend: kpis.totalStockKg > 5000 ? 'up' : 'down',       icon: '📦' },
        { title: 'Pending Approvals',  value: String(kpis.pendingApprovals),                         trend: kpis.pendingApprovals > 0 ? 'warning' : 'up',   icon: '✅' },
      ],
      summary: kpis,
    };
  }

  /* ─── Main chat with history ───────────────────────────────── */
  async chat(message: string, _userId: string, history: ChatTurn[]): Promise<{ reply: string; sources: string[] }> {
    const context = await this.buildContext();

    // Try Cohere with full conversation history
    if (this.cohereApiKey && this.cohereApiKey.length > 10) {
      try {
        const cohereReply = await this.callCohere(message, context, history);
        if (cohereReply) return { reply: cohereReply, sources: ['Cohere AI', 'Coffee ERP Live Data'] };
      } catch { /* fall through */ }
    }

    // Smart conversational fallback
    return { reply: this.buildConversationalReply(message.toLowerCase(), context, history), sources: ['Coffee ERP Live Data'] };
  }

  /* ─── Cohere with chat history ─────────────────────────────── */
  private async callCohere(message: string, context: any, history: ChatTurn[]): Promise<string | null> {
    const { kpis } = context;

    const systemPrompt = `You are Brew — the friendly, conversational AI assistant for Design Flavor Coffee ERP in Ethiopia.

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
- If the user seems confused, offer specific options to choose from
- Never dump a list of bullet points unless explicitly asked
- Always end with a natural follow-up question related to what they just asked

EXAMPLES of good replies:
User: "how are orders?"
AI: "We have ${kpis.activeOrders} active orders right now — ${kpis.weeklyOrders} new ones came in this week. Would you like to know which ones are urgent or see the revenue breakdown?"

User: "stock status"
AI: "We're sitting at ${(kpis.totalStockKg ?? 0).toFixed(0)} kg total inventory. ${kpis.totalStockKg < 3000 ? "That's on the lower side — worth checking which lots are running low." : "Levels look healthy!"} Want me to break it down by origin or lot type?"`;

    // Build Cohere chat history format
    const chatHistory = history.slice(-8).map(h => ({
      role: h.role === 'assistant' ? 'CHATBOT' : 'USER',
      message: h.content.slice(0, 500), // trim long messages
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

    return new Promise((resolve) => {
      const req = https.request({
        hostname: 'api.cohere.ai',
        path: '/v1/chat',
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.cohereApiKey}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: 15000,
      }, (res: any) => {
        let data = '';
        res.on('data', (d: any) => data += d);
        res.on('end', () => {
          try {
            if (res.statusCode !== 200) { resolve(null); return; }
            const j = JSON.parse(data);
            const text = j?.text ?? j?.message?.content?.[0]?.text ?? null;
            resolve(text && text.length > 10 ? text : null);
          } catch { resolve(null); }
        });
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => { req.destroy(); resolve(null); });
      req.write(payload);
      req.end();
    });
  }

  /* ─── Conversational smart fallback ───────────────────────── */
  private buildConversationalReply(msg: string, ctx: any, history: ChatTurn[]): string {
    const { kpis, inventory, recentOrders } = ctx;
    const lastUserMsg = history.filter(h => h.role === 'user').slice(-2).map(h => h.content.toLowerCase()).join(' ');
    const isFollowUp = history.length > 2;

    // Detect follow-up context from history
    const prevTopic = this.detectTopic(lastUserMsg);
    const curTopic  = this.detectTopic(msg);
    const topic     = curTopic !== 'unknown' ? curTopic : prevTopic;

    // Yes/no handling for follow-up questions
    if (isFollowUp && (msg.includes('yes') || msg === 'y' || msg.includes('sure') || msg.includes('please') || msg.includes('ok'))) {
      return this.expandTopic(prevTopic, kpis, inventory, recentOrders);
    }
    if (isFollowUp && (msg.includes('no') || msg === 'n' || msg.includes('not now') || msg.includes('never mind'))) {
      return `No problem! 😊 Is there something else about the business you'd like to check on?`;
    }

    switch (topic) {
      case 'greeting':
        return `Hey there! 👋 I'm Brew, your ERP assistant. Right now we have **${kpis.activeOrders} active orders** and **${(kpis.totalStockKg ?? 0).toFixed(0)} kg** in stock. What would you like to look into today — operations, finance, or something specific?`;

      case 'inventory':
        const topLot = inventory[0];
        return `We currently have **${(kpis.totalStockKg ?? 0).toFixed(0)} kg** total inventory. ${topLot ? `The largest lot is **${topLot.origin?.name ?? 'Unknown'}** at ${topLot.availableWeightKg.toFixed(0)} kg.` : ''} ${kpis.totalStockKg < 3000 ? `Stock is running a bit low — might be worth placing a procurement order soon.` : `Levels look healthy.`} Want me to break it down by origin or check specific lots?`;

      case 'orders':
        const recent = recentOrders[0];
        return `We have **${kpis.activeOrders} active orders** in the pipeline right now, with **${kpis.weeklyOrders}** new ones this week. ${recent ? `The most recent is from **${recent.customer?.name ?? 'a customer'}** (${recent.status}).` : ''} Would you like to see which orders are urgent or check revenue from these?`;

      case 'finance':
        return `This month we've brought in **ETB ${(kpis.monthlyRevenue ?? 0).toLocaleString()}** in revenue. ${kpis.overduePayments > 0 ? `We have **${kpis.overduePayments}** overdue invoices that need following up.` : `All invoices are current — no overdue payments. ✅`} Want me to pull up the AR aging breakdown or expense summary?`;

      case 'machines':
        return `${kpis.machinesInMaintenance > 0 ? `⚠️ **${kpis.machinesInMaintenance}** machine(s) are currently in maintenance, which could affect production capacity.` : `All machines are operational right now.`} Would you like to check which machines are affected or look at the production schedule?`;

      case 'hr':
        return `We have **${kpis.activeEmployees}** active employees on the roster. ${kpis.pendingApprovals > 0 ? `There are **${kpis.pendingApprovals}** pending approvals — some might be leave requests.` : `No pending leave requests right now.`} Would you like to check attendance records, run payroll, or review leave applications?`;

      case 'approvals':
        return `${kpis.pendingApprovals > 0 ? `There are **${kpis.pendingApprovals}** items waiting for your approval right now — these could be expenses, leave requests, or procurement orders.` : `Your approvals queue is clear — nothing pending! ✅`} Would you like to go through the pending approvals or check a specific category?`;

      case 'quality':
        return `Quality control runs at two stages — **green coffee inspection** (defects, moisture, grading) and **cupping sessions** (SCA scoring). ${kpis.activeOrders > 0 ? `With ${kpis.activeOrders} active orders, maintaining quality standards is key right now.` : ``} Would you like to log a new inspection, review recent cupping scores, or check rejected lots?`;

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

  private expandTopic(topic: string, kpis: any, inventory: any[], recentOrders: any[]): string {
    switch (topic) {
      case 'inventory':
        const topLots = inventory.slice(0, 4).map((l: any) =>
          `${l.origin?.name ?? 'Unknown'}: ${l.availableWeightKg.toFixed(0)} kg (${l.type})`
        ).join(', ');
        return `Here's the breakdown: **${topLots || 'No active lots found'}**. Total: ${(kpis.totalStockKg ?? 0).toFixed(0)} kg. Want to place a procurement order or check quality status for any of these?`;
      case 'orders':
        const orderList = recentOrders.slice(0, 4).map((o: any) =>
          `**${o.orderNo}** — ${o.customer?.name ?? 'Customer'} (${o.status})`
        ).join(', ');
        return `Recent orders: ${orderList || 'None yet'}. Would you like to confirm any pending orders or check delivery status?`;
      case 'finance':
        return `Overdue receivables: **${kpis.overduePayments}** customers. I'd recommend checking the AR Aging report in the Payments module to prioritize follow-ups. Want me to summarize the expense breakdown instead?`;
      case 'approvals':
        return `The pending approvals likely include expense claims, leave requests, or procurement orders. Head to the **Approvals** section in the sidebar to action them. Want to know which category has the most pending items?`;
      default:
        return `Here are the full details — active orders: **${kpis.activeOrders}**, stock: **${(kpis.totalStockKg ?? 0).toFixed(0)} kg**, revenue: **ETB ${(kpis.monthlyRevenue ?? 0).toLocaleString()}**. Anything specific you'd like to drill into?`;
    }
  }

  private detectTopic(msg: string): string {
    if (!msg) return 'unknown';
    if (msg.match(/\b(hi|hello|hey|good morning|good afternoon|greet|start|begin)\b/)) return 'greeting';
    if (msg.match(/\b(stock|inventory|lot|kg|coffee|warehouse|storage)\b/)) return 'inventory';
    if (msg.match(/\b(order|sale|customer|client|revenue|sell|sold)\b/)) return 'orders';
    if (msg.match(/\b(financ|money|payment|invoice|revenue|overdue|debt|banking|expense|payroll|budget)\b/)) return 'finance';
    if (msg.match(/\b(machine|equipment|roaster|huller|maintenance|repair|breakdown)\b/)) return 'machines';
    if (msg.match(/\b(staff|hr|employee|leave|attend|payroll|hire|absent)\b/)) return 'hr';
    if (msg.match(/\b(approv|pending|review|reject|workflow|sign\s*off)\b/)) return 'approvals';
    if (msg.match(/\b(quality|inspect|cupping|defect|moisture|sca|score|grade)\b/)) return 'quality';
    if (msg.match(/\b(yield|loss|wastage|efficiency|processing|roast|batch)\b/)) return 'yield';
    if (msg.match(/\b(deliver|ship|dispatch|logistics|transport|driver)\b/)) return 'delivery';
    if (msg.match(/\b(summary|overview|status|today|dashboard|performance|report)\b/)) return 'summary';
    if (msg.match(/\b(help|what can|how|guide|show me|explain)\b/)) return 'help';
    return 'unknown';
  }

  /* ─── Build live context ───────────────────────────────────── */
  private async buildContext() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [revenue, activeOrders, totalStock, employees, pendingApprovals,
           overduePayments, machinesInMaintenance, weeklyOrders, recentOrders, inventory] =
      await Promise.all([
        this.prisma.customerReceivable.aggregate({ _sum: { totalAmount: true }, where: { createdAt: { gte: startOfMonth } } }),
        this.prisma.order.count({ where: { status: { in: ['CONFIRMED','IN_PRODUCTION','PACKED','OUT_FOR_DELIVERY'] } } }),
        this.prisma.inventoryLot.aggregate({ _sum: { availableWeightKg: true }, where: { isActive: true } }),
        this.prisma.user.count({ where: { status: 'ACTIVE' } }),
        this.prisma.approval.count({ where: { status: 'PENDING' } }),
        this.prisma.customerReceivable.count({ where: { status: 'OVERDUE' } }),
        this.prisma.machine.count({ where: { status: 'MAINTENANCE' } }),
        this.prisma.order.count({ where: { createdAt: { gte: weekAgo } } }),
        this.prisma.order.findMany({ take: 5, orderBy: { createdAt: 'desc' }, include: { customers: { select: { name: true } } } }),
        this.prisma.inventoryLot.findMany({ where: { isActive: true }, include: { coffee_origins: true }, take: 10, orderBy: { availableWeightKg: 'desc' } }),
      ]);

    return {
      kpis: {
        monthlyRevenue: revenue._sum.totalAmount ?? 0,
        activeOrders, totalStockKg: totalStock._sum.availableWeightKg ?? 0,
        activeEmployees: employees, pendingApprovals, overduePayments,
        machinesInMaintenance, weeklyOrders,
      },
      recentOrders,
      inventory,
    };
  }
}
