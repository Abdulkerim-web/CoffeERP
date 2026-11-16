const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

async function main() {
  const admin = await p.user.findFirst({ where: { email: 'admin@coffeeerp.com' } });
  if (!admin) { console.log('No admin user'); return; }

  const count = await p.notification.count({ where: { userId: admin.id } });
  if (count > 5) { console.log(`Already have ${count} notifications ✅`); return; }

  // Valid NotificationType: ORDER | APPROVAL | STOCK_ALERT | PAYMENT | DELIVERY | MAINTENANCE | PAYROLL | GENERAL
  const items = [
    { title:'Low Stock Alert',      message:'Yirgacheffe Green Coffee lot below minimum threshold (120 kg remaining)', type:'STOCK_ALERT', isRead:false },
    { title:'New Order Received',   message:'Order #ORD-2851 from Addis Coffee House — awaiting confirmation',       type:'ORDER',       isRead:false },
    { title:'Approval Required',    message:'Expense claim ETB 85,000 by Yohannes G. is pending your approval',      type:'APPROVAL',    isRead:false },
    { title:'Payment Received',     message:'Invoice INV-2024-089: ETB 125,000 received from Tomoca Coffee PLC',     type:'PAYMENT',     isRead:false },
    { title:'Shipment Departed',    message:'Delivery #DEL-089 to Dubai buyer — 20 bags departed Addis Ababa',       type:'DELIVERY',    isRead:true  },
    { title:'Machine Maintenance',  message:'Roaster #2 is due for scheduled maintenance — please schedule downtime', type:'MAINTENANCE',  isRead:false },
    { title:'Payroll Processed',    message:'November 2024 payroll for 24 employees processed — ETB 892,000',        type:'PAYROLL',     isRead:false },
    { title:'Quality Alert',        message:'Receiving Lot #GRN-2024-156: 18 primary defects — REJECTED',            type:'STOCK_ALERT', isRead:false },
    { title:'Roasting Complete',    message:'Batch #RB-162 Guji Natural completed — Yield: 84.5%',                   type:'GENERAL',     isRead:true  },
    { title:'Leave Request',        message:'Meron T. applied for 5 days leave (Dec 20–24) — awaiting approval',    type:'APPROVAL',    isRead:true  },
  ];

  for (const n of items) {
    await p.notification.create({ data: { ...n, userId: admin.id } });
  }
  console.log(`✅ Created ${items.length} demo notifications`);
}
main().catch(e=>console.error('Error:',e.message)).finally(()=>p.$disconnect());
