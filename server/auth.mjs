import { betterAuth } from 'better-auth';
import nodemailer from 'nodemailer';

function mailSender(mail) {
  if (mail.mode === 'console') {
    return async ({ to, subject, text }) => { console.info(`[Локальная почта] ${to} — ${subject}\n${text}`); };
  }
  const transport = nodemailer.createTransport(mail.transport);
  return (message) => transport.sendMail({ from: mail.from, ...message });
}

export function createAuth(pool, config, deliver = mailSender(config.mail)) {
  function sendLink(subject, { user, url }) {
    void Promise.resolve()
      .then(() => deliver({ to: user.email, subject, text: url }))
      .catch(() => console.error(`Не удалось отправить письмо «${subject}». Проверьте настройки SMTP.`));
    return Promise.resolve();
  }

  return betterAuth({
    appName: 'Твоё.Пространство',
    database: pool,
    baseURL: config.origin,
    secret: config.secret,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      autoSignIn: false,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: (message) => sendLink('Восстановление пароля', message),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      sendVerificationEmail: (message) => sendLink('Подтверждение электронной почты', message),
    },
    rateLimit: { enabled: true },
    advanced: {
      useSecureCookies: config.origin.startsWith('https:'),
      ipAddress: { ipAddressHeaders: ['x-prostranstvo-client-ip'] },
    },
  });
}
