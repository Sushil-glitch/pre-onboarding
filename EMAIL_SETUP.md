# Email Setup Guide — OnboardPro

## Environment Variables (Backend / Render)
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=aksahraenterprises@gmail.com
SMTP_PASS=<your-16-char-app-password>
SMTP_FROM=Akshara Support Desk <aksahraenterprises@gmail.com>
COMPANY_NAME=OnboardPro
SUPPORT_EMAIL=aksahraenterprises@gmail.com
FRONTEND_URL=https://ae-preonboarding.vercel.app
APP_TIMEZONE=Asia/Kolkata
```

- TLS/SSL (`secure: true`) is enabled automatically when `SMTP_PORT=465`.
- Never commit actual SMTP credentials or `backend/.env` to GitHub.
- Email delivery failures are stored in `EmailLog` with exponential retries (up to 3 retries) and processed every 2 minutes by `processPendingRetries()`.
