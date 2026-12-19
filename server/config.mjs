function required(env, key) {
  const value = env[key];
  if (!value?.trim()) throw new Error(`Укажите ${key} в окружении сервера.`);
  return value;
}

function parsePort(value, key) {
  const result = Number(value);
  if (!Number.isInteger(result) || result < 1 || result > 65535) throw new Error(`Некорректный ${key}.`);
  return result;
}

const loopback = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function readConfig(env = process.env) {
  const databaseUrl = required(env, 'DATABASE_URL');
  const secret = required(env, 'BETTER_AUTH_SECRET');
  if (secret.length < 32) throw new Error('BETTER_AUTH_SECRET должен содержать не менее 32 символов.');

  const appUrl = new URL(required(env, 'APP_ORIGIN'));
  const local = env.NODE_ENV !== 'production' && loopback.has(appUrl.hostname);
  if (appUrl.href !== `${appUrl.origin}/` ||
      (appUrl.protocol !== 'https:' && !(local && appUrl.protocol === 'http:'))) {
    throw new Error('APP_ORIGIN должен быть HTTPS-адресом приложения без пути или HTTP-адресом на loopback для разработки.');
  }

  const host = env.HOST || '127.0.0.1';
  const port = parsePort(env.PORT || '3001', 'PORT');
  const mailMode = env.MAIL_MODE || 'smtp';
  const base = {
    databaseUrl, secret, origin: appUrl.origin, host, port,
    trustLoopbackProxy: env.TRUST_LOOPBACK_PROXY === 'true',
  };

  if (mailMode === 'console') {
    if (!local || !loopback.has(host)) throw new Error('MAIL_MODE=console доступен только на локальном стенде.');
    return { ...base, mail: { mode: 'console' } };
  }
  if (mailMode !== 'smtp') throw new Error('MAIL_MODE должен быть smtp или console.');

  const smtpHost = required(env, 'SMTP_HOST');
  const smtpPort = parsePort(env.SMTP_PORT || '587', 'SMTP_PORT');
  const smtpFrom = required(env, 'SMTP_FROM');
  if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) {
    throw new Error('Укажите SMTP_USER и SMTP_PASSWORD вместе.');
  }
  return {
    ...base,
    mail: {
      mode: 'smtp',
      from: smtpFrom,
      transport: {
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        requireTLS: smtpPort !== 465 && !(local && loopback.has(smtpHost)),
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
      },
    },
  };
}
