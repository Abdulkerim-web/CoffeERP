"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function verifyUsers() {
    console.log('='.repeat(80));
    console.log('USER ACCOUNT VERIFICATION POST-CLEANUP');
    console.log('='.repeat(80));
    console.log('\n📋 Verifying User Accounts and Roles\n');
    try {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                status: true
            },
            orderBy: {
                role: 'asc'
            }
        });
        console.log(`Total Users: ${users.length}\n`);
        const roleGroups = users.reduce((acc, user) => {
            if (!acc[user.role]) {
                acc[user.role] = [];
            }
            acc[user.role].push(user);
            return acc;
        }, {});
        for (const [role, roleUsers] of Object.entries(roleGroups)) {
            console.log(`${role} (${roleUsers.length}):`);
            for (const user of roleUsers) {
                const status = user.status === 'ACTIVE' ? '✓ Active' : `✗ ${user.status}`;
                console.log(`  ${status} - ${user.name} (${user.email})`);
            }
            console.log('');
        }
        console.log('='.repeat(80));
        console.log('✅ User verification complete');
        console.log('='.repeat(80));
    }
    catch (error) {
        console.error('❌ Error during verification:', error);
    }
    finally {
        await prisma.$disconnect();
    }
}
verifyUsers();
