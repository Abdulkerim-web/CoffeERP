# Production Configuration Guide

## Environment Variables

### SMTP Configuration (Email Notifications)

```env
# Email Service Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-specific-password
SMTP_FROM=noreply@coffee-erp.com
```

#### Gmail Setup
1. Enable 2-Factor Authentication on your Google Account
2. Generate an App Password:
   - Go to Google Account → Security → 2-Step Verification → App passwords
   - Select "Mail" and "Other (Custom name)"
   - Name it "Coffee ERP"
   - Copy the 16-character password
3. Use this password as `SMTP_PASSWORD`

#### Other SMTP Providers

**SendGrid**
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=apikey
SMTP_PASSWORD=your-sendgrid-api-key
```

**AWS SES**
```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-ses-smtp-username
SMTP_PASSWORD=your-ses-smtp-password
```

**Mailgun**
```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=postmaster@your-domain.mailgun.org
SMTP_PASSWORD=your-mailgun-password
```

### Telegram Configuration

```env
# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=-1001234567890
```

#### Telegram Bot Setup

1. **Create a Bot**:
   - Open Telegram and search for `@BotFather`
   - Send `/newbot` command
   - Follow prompts to name your bot (e.g., "Coffee ERP Alerts")
   - Copy the API token provided

2. **Get Chat ID for Direct Messages**:
   - Send a message to your bot
   - Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
   - Look for `"chat":{"id":123456789}` in the response
   - Use this ID as `TELEGRAM_CHAT_ID`

3. **Get Chat ID for Groups**:
   - Add your bot to a group
   - Send a message in the group
   - Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
   - Look for `"chat":{"id":-1001234567890}` (note the negative number)
   - Use this ID as `TELEGRAM_CHAT_ID`

4. **Get Chat ID for Channels**:
   - Add your bot as an administrator to the channel
   - The chat ID will be in the format: `-100<channel_id>`

### Database Configuration

```env
# PostgreSQL Configuration
DATABASE_URL="postgresql://user:password@localhost:5432/coffee_erp?schema=public"
```

For production, use a managed database service:
- **AWS RDS**: Automated backups, scaling, security
- **Heroku Postgres**: Simple setup, good for small-medium apps
- **DigitalOcean Managed Databases**: Cost-effective, reliable
- **Google Cloud SQL**: Integrated with GCP services

### JWT Configuration

```env
# Security Configuration
JWT_SECRET=generate-a-strong-random-secret-here-minimum-32-characters
JWT_EXPIRATION=7d
```

Generate a secure JWT secret:
```bash
# Using OpenSSL
openssl rand -base64 32

# Using Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### AI Configuration (Optional)

```env
# OpenAI Configuration for AI Assistant
OPENAI_API_KEY=sk-proj-...your-key...
```

Get your API key from: https://platform.openai.com/api-keys

## Alert Configuration

### Alert Types and Triggers

| Alert Type | Trigger Condition | Recommended Actions |
|------------|------------------|---------------------|
| `LOW_STOCK` | Quantity ≤ threshold | Auto-create purchase order |
| `HIGH_STOCK` | Quantity ≥ threshold | Review inventory levels |
| `EXPIRING_SOON` | Days until expiry ≤ threshold | Promote or discount items |
| `EXPIRED` | Expiry date passed | Remove from inventory |
| `PAYMENT_DUE` | Due date approaching | Send payment reminder |
| `PAYMENT_OVERDUE` | Due date passed | Escalate to collections |
| `ORDER_PENDING` | Order status = PENDING | Process order |
| `PURCHASE_RECEIVED` | Purchase order received | Update inventory |

### Alert Rule Examples

#### Low Stock Alert
```json
{
  "name": "Low Stock - Arabica Beans",
  "type": "LOW_STOCK",
  "conditions": {
    "productId": "abc123",
    "threshold": 50
  },
  "actions": {
    "notifications": ["EMAIL", "TELEGRAM"],
    "recipients": ["warehouse@coffee-erp.com"],
    "createPurchaseOrder": true
  },
  "isActive": true
}
```

#### Payment Overdue Alert
```json
{
  "name": "Overdue Payments - High Priority Customers",
  "type": "PAYMENT_OVERDUE",
  "conditions": {
    "daysOverdue": 30,
    "minAmount": 1000
  },
  "actions": {
    "notifications": ["EMAIL", "TELEGRAM"],
    "recipients": ["finance@coffee-erp.com", "manager@coffee-erp.com"],
    "escalate": true
  },
  "isActive": true
}
```

## Scheduled Reports Configuration

### Report Schedule Format

Use cron expressions to schedule reports:

| Schedule | Cron Expression | Description |
|----------|----------------|-------------|
| Every day at 8 AM | `0 8 * * *` | Daily morning report |
| Every Monday at 9 AM | `0 9 * * 1` | Weekly report |
| First day of month at 9 AM | `0 9 1 * *` | Monthly report |
| Every 6 hours | `0 */6 * * *` | Frequent updates |
| Weekdays at 6 PM | `0 18 * * 1-5` | End of business day |

### Report Types

#### Sales Report
- **Daily**: Track daily sales performance
- **Weekly**: Analyze weekly trends
- **Monthly**: Month-end financial review

#### Inventory Report
- **Daily**: Monitor stock levels
- **Weekly**: Review inventory turnover
- **Monthly**: Identify slow-moving items

#### Financial Report
- **Daily**: Cash flow summary
- **Weekly**: Accounts receivable/payable
- **Monthly**: Profit & Loss statement

### Example Report Configuration

```json
{
  "name": "Daily Sales Summary",
  "type": "SALES",
  "schedule": "0 8 * * *",
  "format": "PDF",
  "recipients": ["sales@coffee-erp.com", "manager@coffee-erp.com"],
  "parameters": {
    "period": "yesterday",
    "includeDetails": true,
    "groupBy": "product"
  },
  "isActive": true
}
```

## Notification Channels

### Priority Levels

| Priority | Use Case | Recommended Channels |
|----------|----------|---------------------|
| `LOW` | Informational updates | Email, In-app |
| `MEDIUM` | Action required (non-urgent) | Email, In-app |
| `HIGH` | Urgent action needed | Email, Telegram, In-app |
| `CRITICAL` | System critical issues | Telegram, SMS (if available) |

### Channel Configuration

#### Email Notifications
- Best for: Detailed reports, non-urgent alerts
- Setup time: 5 minutes
- Cost: Free (Gmail) or paid (SendGrid, AWS SES)

#### Telegram Notifications
- Best for: Urgent alerts, real-time updates
- Setup time: 3 minutes
- Cost: Free
- Recommended for: Critical stock alerts, payment issues

#### In-App Notifications
- Best for: All notification types
- Always enabled
- Zero configuration required

## Deployment Checklist

### Pre-Deployment

- [ ] Set all environment variables
- [ ] Generate secure JWT secret
- [ ] Configure SMTP credentials
- [ ] Set up Telegram bot (if using)
- [ ] Test database connection
- [ ] Run database migrations
- [ ] Seed initial data (optional)

### Testing Alerts

```bash
# Test SMTP configuration
npm run test:email

# Test Telegram bot
npm run test:telegram

# Trigger test alerts
node backend/test-alerts.js
```

### Post-Deployment

- [ ] Verify email delivery
- [ ] Verify Telegram messages
- [ ] Test alert creation
- [ ] Test scheduled reports
- [ ] Monitor logs for errors
- [ ] Set up backup alerts

## Security Best Practices

### Environment Variables
- Never commit `.env` file to git
- Use environment variable management (AWS Secrets Manager, Heroku Config Vars)
- Rotate JWT secrets periodically
- Use different secrets for dev/staging/prod

### Email Security
- Use app-specific passwords (not main account password)
- Enable 2FA on email accounts
- Whitelist IP addresses if possible
- Monitor for unusual sending patterns

### Telegram Security
- Keep bot token secret
- Don't share chat IDs publicly
- Use group chats for team notifications
- Revoke and regenerate tokens if compromised

### Database Security
- Use SSL/TLS connections
- Restrict database access by IP
- Use strong passwords
- Enable automated backups
- Regularly update dependencies

## Monitoring and Maintenance

### Logs to Monitor
- Failed email deliveries
- Failed Telegram messages
- Alert trigger failures
- Report generation errors
- Database connection issues

### Regular Maintenance
- Review and clean old notifications (30+ days)
- Archive old reports
- Review and update alert thresholds
- Test backup and restore procedures
- Update dependencies monthly

### Performance Optimization
- Index frequently queried fields
- Archive old data
- Optimize report queries
- Use caching for frequent reports
- Monitor database query performance

## Troubleshooting

### Email Not Sending

1. **Check SMTP credentials**:
   ```bash
   # Test connection
   telnet smtp.gmail.com 587
   ```

2. **Gmail specific**:
   - Enable "Less secure app access" OR use App Password
   - Check "Unlock CAPTCHA" if blocked

3. **Check logs**:
   ```bash
   # Backend logs
   tail -f backend/logs/error.log
   ```

### Telegram Not Working

1. **Verify bot token**:
   ```bash
   curl https://api.telegram.org/bot<YOUR_TOKEN>/getMe
   ```

2. **Check chat ID**:
   ```bash
   curl https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates
   ```

3. **Ensure bot is in group** (for group notifications)

### Alerts Not Triggering

1. Check alert rule is active
2. Verify conditions are met
3. Check cron job is running
4. Review application logs
5. Test manually via API

### Reports Not Generating

1. Check schedule cron expression
2. Verify report type is valid
3. Ensure sufficient data exists
4. Check file permissions (for PDF generation)
5. Review error logs

## Support and Resources

- [Nodemailer Documentation](https://nodemailer.com/)
- [Telegram Bot API](https://core.telegram.org/bots/api)
- [Cron Expression Generator](https://crontab.guru/)
- [Prisma Documentation](https://www.prisma.io/docs/)
- [NestJS Documentation](https://docs.nestjs.com/)
