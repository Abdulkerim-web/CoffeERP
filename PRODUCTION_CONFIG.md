# Production Configuration Guide

## Phase 7 & 8 - Alerts, Notifications, and Reports

This guide covers the configuration of SMTP email, Telegram bot, and other production settings for the Coffee Roasting ERP alerting and reporting system.

---

## 📧 SMTP Email Configuration

### 1. Choose Your Email Provider

#### Option A: Gmail (Recommended for Testing/Small Scale)

**Step 1:** Enable 2-Factor Authentication on your Google account
- Go to: https://myaccount.google.com/security
- Enable 2-Step Verification

**Step 2:** Generate App Password
- Go to: https://myaccount.google.com/apppasswords
- Select "Mail" and your device
- Copy the 16-character password (e.g., `abcd efgh ijkl mnop`)

**Step 3:** Configure `.env`
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=abcdefghijklmnop
SMTP_FROM_NAME=Coffee Roasting ERP
SMTP_FROM_EMAIL=your-email@gmail.com
```

**Limitations:**
- Daily sending limit: 500 emails/day
- Rate limited
- Not recommended for production at scale

---

#### Option B: SendGrid (Recommended for Production)

**Step 1:** Create SendGrid Account
- Go to: https://sendgrid.com
- Sign up for free account (100 emails/day free)
- Verify your sender identity

**Step 2:** Generate API Key
- Settings → API Keys → Create API Key
- Select "Full Access" or "Mail Send" permission
- Copy the API key (starts with `SG.`)

**Step 3:** Configure `.env`
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=apikey
SMTP_PASSWORD=SG.your-sendgrid-api-key-here
SMTP_FROM_NAME=Coffee Roasting ERP
SMTP_FROM_EMAIL=noreply@yourdomain.com
```

**Advantages:**
- 100 emails/day free (up to 40,000/month with paid plans)
- Better deliverability
- Detailed analytics
- Production-ready

---

#### Option C: AWS SES (Recommended for Large Scale)

**Step 1:** Set up AWS SES
- Go to AWS Console → Simple Email Service
- Verify your domain or email address
- Request production access (required for sending to any email)

**Step 2:** Get SMTP Credentials
- Go to SES → SMTP Settings → Create SMTP Credentials
- Note the SMTP username and password

**Step 3:** Configure `.env`
```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-aws-smtp-username
SMTP_PASSWORD=your-aws-smtp-password
SMTP_FROM_NAME=Coffee Roasting ERP
SMTP_FROM_EMAIL=noreply@yourdomain.com
```

**Advantages:**
- 62,000 emails/month free (from EC2)
- $0.10 per 1,000 emails after that
- Highly scalable
- Best for production at scale

---

#### Option D: Microsoft 365 / Outlook

**Step 1:** Configure `.env`
```env
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@yourdomain.com
SMTP_PASSWORD=your-password
SMTP_FROM_NAME=Coffee Roasting ERP
SMTP_FROM_EMAIL=your-email@yourdomain.com
```

**Note:** Modern authentication may require app-specific passwords

---

### 2. Test Email Configuration

After configuring, test the email service:

```bash
cd backend
npm run start:dev
```

Then trigger a test alert via the frontend or API:
```bash
curl -X POST http://localhost:3000/api/v1/alerts/trigger/low-stock \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Check your email inbox for the alert notification.

---

## ✈️ Telegram Bot Configuration

### 1. Create a Telegram Bot

**Step 1:** Talk to BotFather
- Open Telegram and search for `@BotFather`
- Send `/newbot`
- Follow prompts to choose a name and username
- Example: `CoffeeERPBot` with username `@coffee_erp_bot`

**Step 2:** Get Bot Token
- BotFather will provide a token like: `123456789:ABCdefGHIjklMNOpqrsTUVwxyz`
- **Keep this secret!**

**Step 3:** Start Your Bot
- Search for your bot in Telegram
- Click "Start" or send `/start`
- This activates the bot

---

### 2. Get Your Chat ID

#### Method A: Using Telegram Web
1. Open https://web.telegram.org
2. Click on your bot
3. Look at the URL: `https://web.telegram.org/k/#-123456789`
4. The number after `#` is your chat ID: `-123456789`

#### Method B: Using API
1. Send a message to your bot in Telegram
2. Visit in browser:
   ```
   https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates
   ```
3. Look for `"chat":{"id":123456789}`

#### Method C: Using @userinfobot
1. Forward any message to `@userinfobot`
2. It will reply with your user ID

---

### 3. Get Group Chat ID (Optional)

To send alerts to a Telegram group:

**Step 1:** Create a Telegram group

**Step 2:** Add your bot to the group
- Click group name → Add Members → Search for your bot

**Step 3:** Make bot an admin (optional but recommended)

**Step 4:** Get Group Chat ID
1. Send a message in the group
2. Visit:
   ```
   https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates
   ```
3. Look for `"chat":{"id":-100123456789}`
4. Group IDs start with `-100`

---

### 4. Configure `.env`

```env
# Bot token from BotFather
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz

# Your personal chat ID or group chat ID
TELEGRAM_CHAT_ID=123456789
# OR for group:
# TELEGRAM_CHAT_ID=-100123456789
```

---

### 5. Test Telegram Configuration

**Option 1:** Via Frontend
1. Go to Alert Rules page
2. Enable Telegram notifications on an alert rule
3. Click "Test" button
4. Check your Telegram for the alert message

**Option 2:** Via API
```bash
curl -X POST http://localhost:3000/api/v1/alerts/trigger/low-stock \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Check your Telegram chat/group for the notification.

---

## 📊 Scheduled Reports Configuration

### 1. Cron Schedule Examples

```bash
# Every day at 9 AM
0 9 * * *

# Every Monday at 9 AM
0 9 * * MON

# Every weekday at 6 PM
0 18 * * MON-FRI

# First day of every month at 9 AM
0 9 1 * *

# Every 6 hours
0 */6 * * *

# Every hour
0 * * * *
```

### 2. Cron Format

```
┌───────────── minute (0 - 59)
│ ┌───────────── hour (0 - 23)
│ │ ┌───────────── day of month (1 - 31)
│ │ │ ┌───────────── month (1 - 12)
│ │ │ │ ┌───────────── day of week (0 - 7) (Sunday = 0 or 7)
│ │ │ │ │
* * * * *
```

### 3. Test Report Generation

Via Frontend:
1. Go to Scheduled Reports page (`/scheduled-reports`)
2. Create a new scheduled report
3. Click "Generate" button to test immediately

Via API:
```bash
curl -X POST http://localhost:3000/api/v1/scheduled-reports/:id/generate \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

---

## 🔐 Security Best Practices

### 1. Environment Variables

**Never commit `.env` to version control!**

Ensure `.gitignore` includes:
```
.env
.env.local
.env.production
```

### 2. Use Environment-Specific Files

```bash
# Development
.env.development

# Production
.env.production

# Staging
.env.staging
```

### 3. Secure Telegram Bot Token

- Never expose in client-side code
- Use environment variables only
- Rotate periodically
- If compromised, revoke via BotFather: `/revoke`

### 4. Email Security

- Use app-specific passwords (not account password)
- Enable 2FA on email accounts
- Monitor for unauthorized access
- Use dedicated sending address (not personal email)

---

## 🚀 Deployment Checklist

### Pre-Production

- [ ] Configure SMTP with production credentials
- [ ] Test email delivery to all recipient addresses
- [ ] Create and configure Telegram bot
- [ ] Test Telegram notifications
- [ ] Set up scheduled reports with appropriate cron schedules
- [ ] Test report generation and PDF creation
- [ ] Verify all alert rules are configured correctly
- [ ] Test alert triggers with real data
- [ ] Set up monitoring for email delivery failures
- [ ] Configure backup notification channels

### Production Environment

- [ ] Set `NODE_ENV=production`
- [ ] Use production email service (SendGrid/SES)
- [ ] Enable SSL/TLS for SMTP
- [ ] Set up error logging and monitoring
- [ ] Configure rate limiting
- [ ] Set up database backups
- [ ] Test disaster recovery procedures
- [ ] Document escalation procedures
- [ ] Train staff on notification management

---

## 🐛 Troubleshooting

### Email Not Sending

**Problem:** Emails not arriving

**Solutions:**
1. Check SMTP credentials in `.env`
2. Verify email provider allows SMTP access
3. Check spam folder
4. Verify recipient email addresses
5. Check backend logs for errors:
   ```bash
   cd backend
   npm run start:dev
   # Check console output
   ```
6. Test with a simple email client:
   ```javascript
   const nodemailer = require('nodemailer');
   const transporter = nodemailer.createTransport({
     host: 'smtp.gmail.com',
     port: 587,
     auth: { user: 'your-email', pass: 'your-password' }
   });
   transporter.sendMail({
     from: 'your-email',
     to: 'test@example.com',
     subject: 'Test',
     text: 'Test email'
   });
   ```

---

### Telegram Not Working

**Problem:** Telegram messages not arriving

**Solutions:**
1. Verify bot token in `.env`
2. Ensure chat ID is correct (including minus sign for groups)
3. Check if bot was blocked by user
4. Verify bot is member of group (if using group)
5. Test bot manually:
   ```bash
   curl https://api.telegram.org/bot<TOKEN>/sendMessage \
     -d chat_id=<CHAT_ID> \
     -d text="Test message"
   ```
6. Check backend logs for errors

---

### Reports Not Generating

**Problem:** Scheduled reports not running

**Solutions:**
1. Verify cron schedule is correct
2. Check if report is enabled (`isEnabled: true`)
3. Verify at least one recipient email is configured
4. Check backend logs for errors
5. Test manual generation first
6. Ensure PDF directory exists and is writable:
   ```bash
   mkdir -p backend/reports
   chmod 755 backend/reports
   ```

---

### Alert Rules Not Triggering

**Problem:** Alerts not firing when conditions are met

**Solutions:**
1. Verify alert rule is enabled
2. Check threshold values are correct
3. Ensure data exists that meets alert conditions
4. Check if notification channels are enabled
5. Verify recipient roles/emails are configured
6. Test manually via "Test" button in UI
7. Check `lastCheckedAt` timestamp on alert rule

---

## 📞 Support

For additional help:
- Backend Logs: `backend/logs/`
- Database: Check `AlertHistory` and `ReportHistory` tables
- API Documentation: http://localhost:3000/api/docs (Swagger)

---

## 📝 Additional Resources

### Email Testing Services
- [Mailtrap](https://mailtrap.io) - Email testing sandbox
- [MailHog](https://github.com/mailhog/MailHog) - Local email testing

### Telegram Resources
- [BotFather Documentation](https://core.telegram.org/bots#6-botfather)
- [Telegram Bot API](https://core.telegram.org/bots/api)

### Cron Resources
- [Crontab Guru](https://crontab.guru) - Cron schedule expression editor
- [Cron Job Monitor](https://cronitor.io) - Production cron monitoring

---

**Last Updated:** November 2026  
**Version:** 1.0  
**Project:** Coffee Roasting ERP - Phase 7 & 8
