require('dotenv').config();
const { Bot, InputFile } = require('grammy');

const { BONUS_AMOUNT, BONUS_COOLDOWN_MS, CAPTCHA_TTL_MS, ADMIN_ID } = require('./config');
const { data, saveData, getProfile, addHistory, getTop } = require('./data');
const { escapeHtml, displayName, userMention, fmtNum } = require('./helpers');
const { generateCode, generateCaptchaImage } = require('./captcha');
const { GAMES_TEXTS } = require('./games');
const { installRoulette } = require('./roulette');
const { installMines } = require('./mines');

const bot = new Bot(process.env.BOT_TOKEN);

const CAPTCHA_RETRY_MS = 30 * 1000;

// ============================================================
// Локализация
// ============================================================

const L = {
  profile:     { ru: '👤 Профиль',      uk: '👤 Профіль',       en: '👤 Profile' },
  hogwarts:    { ru: '🔮 Хогвартс',     uk: '🔮 Гоґвортс',      en: '🔮 Hogwarts' },
  commands:    { ru: '📋 Команды',      uk: '📋 Команди',       en: '📋 Commands' },
  donate:      { ru: '🛒 Донат',        uk: '🛒 Донат',         en: '🛒 Donate' },
  tournaments: { ru: '🏆 Турниры',      uk: '🏆 Турніри',       en: '🏆 Tournaments' },
  chats:       { ru: '💬 Чаты',         uk: '💬 Чати',          en: '💬 Chats' },
  clans:       { ru: '🏰 Кланы',        uk: '🏰 Клани',         en: '🏰 Clans' },
  games:       { ru: '🎮 Игры',         uk: '🎮 Ігри',          en: '🎮 Games' },
  bonus:       { ru: '🎁 Бонус',        uk: '🎁 Бонус',         en: '🎁 Bonus' },
  policy:      { ru: 'Политика',        uk: 'Політика',         en: 'Policy' },
  changeLang:  { ru: 'Изменить язык',   uk: 'Змінити мову',     en: 'Change language' }
};

const T = {
  chooseLang: {
    ru: 'Выберите язык:',
    uk: 'Виберіть мову:',
    en: 'Choose a language:'
  },
  underDevelopment: {
    ru: (name) => `«${name}» — раздел в разработке 🔧`,
    uk: (name) => `«${name}» — розділ у розробці 🔧`,
    en: (name) => `«${name}» — section under development 🔧`
  },
  bonusCooldown: {
    ru: 'Бонус пока недоступен. Попробуйте позже.',
    uk: 'Бонус поки недоступний. Спробуйте пізніше.',
    en: 'Bonus is not available yet. Try again later.'
  },
  captchaAlreadySent: {
    ru: 'Введите код с картинки, который уже отправлен.',
    uk: 'Введіть код з картинки, який уже надіслано.',
    en: 'Enter the code from the picture that has already been sent.'
  },
  captchaTooOften: {
    ru: 'Слишком часто. Подождите немного и попробуйте снова.',
    uk: 'Занадто часто. Зачекайте трохи і спробуйте знову.',
    en: 'Too often. Wait a bit and try again.'
  },
  captchaCaption: {
    ru: 'Введите код с картинки:',
    uk: 'Введіть код з картинки:',
    en: 'Enter the code from the picture:'
  },
  captchaExpired: {
    ru: 'Время на ввод кода истекло. Нажмите «🎁 Бонус» ещё раз.',
    uk: 'Час на введення коду минув. Натисніть «🎁 Бонус» ще раз.',
    en: 'Time to enter the code has expired. Tap "🎁 Bonus" again.'
  },
  captchaWrong: {
    ru: 'Неверный код. Нажмите «🎁 Бонус» и попробуйте ещё раз.',
    uk: 'Неправильний код. Натисніть «🎁 Бонус» і спробуйте ще раз.',
    en: 'Wrong code. Tap "🎁 Bonus" and try again.'
  },
  bonusDone: {
    ru: (n) => `Вам начислено: <b>${n} GRAM</b>\n\nСледующий бонус будет доступен через 6:00`,
    uk: (n) => `Вам нараховано: <b>${n} GRAM</b>\n\nНаступний бонус буде доступний через 6:00`,
    en: (n) => `You have received: <b>${n} GRAM</b>\n\nThe next bonus will be available in 6:00`
  },
  profileId:   { ru: '🆔', uk: '🆔', en: '🆔' },
  balance:     { ru: '💰 Баланс:',       uk: '💰 Баланс:',        en: '💰 Balance:' },
  galleons:    { ru: '🪙 {n} галеонов',  uk: '🪙 {n} галеонів',   en: '🪙 {n} galleons' },
  stats:       { ru: 'Характеристики:',  uk: 'Характеристики:',   en: 'Stats:' },
  clan:        { ru: '🏰 Клан:',         uk: '🏰 Клан:',          en: '🏰 Clan:' },
  balanceLine: {
    ru: (b) => `💰 Баланс: ${b} GRAM`,
    uk: (b) => `💰 Баланс: ${b} GRAM`,
    en: (b) => `💰 Balance: ${b} GRAM`
  },
  noRights: {
    ru: '❌ У вас нет прав',
    uk: '❌ У вас немає прав',
    en: '❌ You do not have permission'
  },
  giveadminUsage: {
    ru: '❌ Укажите положительное число монет после команды, например: /giveadmin 10',
    uk: '❌ Вкажіть додатне число монет після команди, наприклад: /giveadmin 10',
    en: '❌ Specify a positive number after the command, for example: /giveadmin 10'
  },
  giveadminBadAmount: {
    ru: '❌ Сумма должна быть положительным числом. Пример: /giveadmin 10',
    uk: '❌ Сума має бути додатним числом. Приклад: /giveadmin 10',
    en: '❌ The amount must be a positive number. Example: /giveadmin 10'
  },
  giveadminDone: {
    ru: (n) => `получил ${n} GRAM от системы`,
    uk: (n) => `отримав ${n} GRAM від системи`,
    en: (n) => `has received ${n} GRAM from the system`
  },
  resetbonusPlayerNotFound: {
    ru: '❌ Игрок с таким ID не найден.',
    uk: '❌ Гравця з таким ID не знайдено.',
    en: '❌ Player with this ID not found.'
  },
  resetbonusUsage: {
    ru: '❌ Ответьте командой на сообщение игрока или укажите его ID: /resetbonus 123456789',
    uk: '❌ Відповідайте командою на повідомлення гравця або вкажіть його ID: /resetbonus 123456789',
    en: '❌ Reply to a player\'s message with this command or specify their ID: /resetbonus 123456789'
  },
  resetbonusDone: {
    ru: '✅ Таймер бонуса сброшен для',
    uk: '✅ Таймер бонусу скинуто для',
    en: '✅ Bonus timer has been reset for'
  },
  transferReplyNeeded: {
    ru: '❌ Ответьте этой командой на сообщение получателя.',
    uk: '❌ Відповідайте цією командою на повідомлення отримувача.',
    en: '❌ Reply to the recipient\'s message with this command.'
  },
  transferNoBots: {
    ru: '❌ Нельзя переводить монеты ботам.',
    uk: '❌ Не можна переказувати монети ботам.',
    en: '❌ You cannot transfer coins to bots.'
  },
  transferNoSelf: {
    ru: '❌ Нельзя переводить монеты самому себе.',
    uk: '❌ Не можна переказувати монети самому собі.',
    en: '❌ You cannot transfer coins to yourself.'
  },
  transferBadAmount: {
    ru: '❌ Сумма должна быть положительным числом.',
    uk: '❌ Сума має бути додатним числом.',
    en: '❌ The amount must be a positive number.'
  },
  transferNotEnough: {
    ru: (b) => `❌ Недостаточно средств. Ваш баланс: ${b} GRAM`,
    uk: (b) => `❌ Недостатньо коштів. Ваш баланс: ${b} GRAM`,
    en: (b) => `❌ Not enough funds. Your balance: ${b} GRAM`
  },
  transferPlayerNotFound: {
    ru: '❌ Игрок с таким ID не найден.',
    uk: '❌ Гравця з таким ID не знайдено.',
    en: '❌ Player with this ID not found.'
  },
  transferDone: {
    ru: (n) => `перевел ${n} GRAM для`,
    uk: (n) => `переказав ${n} GRAM для`,
    en: (n) => `transferred ${n} GRAM to`
  },
  historyType: {
    'перевод к':  { ru: 'перевод к',  uk: 'переказ до',  en: 'transfer to' },
    'перевод от': { ru: 'перевод от', uk: 'переказ від', en: 'transfer from' }
  },
  historyEmpty: {
    ru: '📭 История пуста.',
    uk: '📭 Історія порожня.',
    en: '📭 History is empty.'
  },
  historyHeader: {
    ru: '📜 Последние операции:',
    uk: '📜 Останні операції:',
    en: '📜 Recent operations:'
  },
  chatsText: {
    ru: `Новостной канал
@gram_chaneli

1. Общий чат 🌍 @gram_chatikc
Группа со всеми играми, доступное общение.

2. 🔴 GRAM ROULETTEKA ⚫ @gram_roulettka
Основной чат для игры в рулетку. Другие игры отключены.`,
    uk: `Новинний канал
@gram_chaneli

1. Загальний чат 🌍 @gram_chatikc
Група з усіма іграми, доступне спілкування.

2. 🔴 GRAM ROULETTEKA ⚫ @gram_roulettka
Основний чат для гри в рулетку. Інші ігри вимкнено.`,
    en: `News channel
@gram_chaneli

1. General chat 🌍 @gram_chatikc
A group with all games, open communication.

2. 🔴 GRAM ROULETTEKA ⚫ @gram_roulettka
The main chat for playing roulette. Other games are disabled.`
  }
};

const WELCOME_TEXTS = {
  ru: `👋 <b>Добро пожаловать</b>!

<b>GRAM</b> — это развлекательный бот для вашего чата:

• ⚔️ Создание собственного клана
• 🏆 Участие в турнирах
• 🎮 Мини-игры
• 🤺 Дуэли

Запуская бота, вы автоматически соглашаетесь с условиями использования.

Добавить бота в <a href="https://t.me/${process.env.BOT_USERNAME}?startgroup=true">чат</a>`,
  uk: `👋 <b>Вітаємо</b>!

<b>GRAM</b> — це розважальний бот для вашого чату:

• ⚔️ Створення власного клану
• 🏆 Участь у турнірах
• 🎮 Міні-ігри
• 🤺 Дуелі

Запускаючи бота, ви автоматично погоджуєтеся з умовами використання.

Додати бота в <a href="https://t.me/${process.env.BOT_USERNAME}?startgroup=true">чат</a>`,
  en: `👋 <b>Welcome</b>!

<b>GRAM</b> is an entertainment bot for your chat:

• ⚔️ Create your own clan
• 🏆 Take part in tournaments
• 🎮 Mini-games
• 🤺 Duels

By launching the bot, you automatically agree to the terms of use.

Add the bot to a <a href="https://t.me/${process.env.BOT_USERNAME}?startgroup=true">chat</a>`
};

// Основная клавиатура под язык
function menuFor(lang) {
  return {
    keyboard: [
      [{ text: L.profile[lang] }, { text: L.hogwarts[lang] }],
      [{ text: L.commands[lang] }, { text: L.donate[lang] }],
      [{ text: L.tournaments[lang] }],
      [{ text: L.chats[lang] }, { text: L.clans[lang] }],
      [{ text: L.games[lang] }, { text: L.bonus[lang] }],
      [{ text: L.policy[lang] }, { text: L.changeLang[lang] }]
    ],
    resize_keyboard: true,
  };
}

// Регулярка, срабатывающая на одну и ту же кнопку на любом языке
function hearsAny(dict) {
  const parts = Object.values(dict).map(
    (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  );
  return new RegExp('^' + parts.join('|') + '$', 'i');
}

// ============================================================
// Капча
// ============================================================
const pendingCaptcha = new Map(); // userId -> { code, expiresAt }

const CAPTCHA_BTN = {
  renew:  { ru: '🔄 Новый код', uk: '🔄 Новий код',  en: '🔄 New code' },
  cancel: { ru: '❌ Отменить',   uk: '❌ Скасувати', en: '❌ Cancel' }
};

function captchaKeyboardFor(lang) {
  return {
    inline_keyboard: [
      [
        { text: CAPTCHA_BTN.renew[lang], callback_data: 'captcha_new' },
        { text: CAPTCHA_BTN.cancel[lang], callback_data: 'captcha_cancel' }
      ]
    ]
  };
}

async function sendCaptcha(ctx, p) {
  const now = Date.now();
  const code = generateCode();
  pendingCaptcha.set(p.id, { code, expiresAt: now + CAPTCHA_TTL_MS });

  const img = generateCaptchaImage(code);
  await ctx.replyWithPhoto(new InputFile(img, 'captcha.png'), {
    caption: T.captchaCaption[p.lang],
    reply_markup: captchaKeyboardFor(p.lang)
  });
}

// ============================================================
// Справочник команд (на трёх языках)
// ============================================================
const COMMANDS_TEXTS = {
  ru: `б или баланс — проверка вашего баланса 💰
п сумма — перевод монет в ответ на сообщение пользователя
п id сумма — перевод монет через ID пользователя.
/профиль — просмотр вашего профиля.
/история — просмотр истории переводов и дуэлей
/дуэль — вызывает подбор соперника для дуэли в чате. Напишите «дуэль» в ответ на сообщение любого участника, чтобы начать атаку ⚔️
/top n — просмотр топа пользователей по балансу
n — количество пользователей в топе (максимум 50)

🌐 Смена языка бота в вашей группе:
/lang uk — украинский язык
/lang ru — русский язык
/lang en — английский язык

Функция казна
казна — подключение казны и проверка текущего баланса
казна n — пополнение казны на n GRAM
награда n — выдача вознаграждения из казны за приглашение (сумма — от 1000 до 2000 GRAM)`,

  uk: `б або баланс — перевірка вашого балансу 💰
п сума — переказ монет у відповідь на повідомлення користувача
п id сума — переказ монет через ID користувача.
/профіль — перегляд вашого профілю.
/історія — перегляд історії переказів і дуелей
/дуель — викликає підбір суперника для дуелі в чаті. Напишіть «дуель» у відповідь на повідомлення будь-якого учасника, щоб почати атаку ⚔️
/top n — перегляд топу користувачів за балансом
n — кількість користувачів у топі (максимум 50)

🌐 Зміна мови бота у вашій групі:
/lang uk — українська мова
/lang ru — російська мова
/lang en — англійська мова

Функція скарбниця
казна — підключення скарбниці та перевірка поточного балансу
казна n — поповнення скарбниці на n GRAM
нагорода n — видача винагороди зі скарбниці за запрошення (сума — від 1000 до 2000 GRAM)`,

  en: `б or баланс — check your balance 💰
п amount — transfer coins by replying to a user's message
п id amount — transfer coins by user ID.
/профіль — view your profile.
/історія — view transfer and duel history
/дуэль — finds an opponent for a duel in the chat. Write «дуэль» as a reply to any participant's message to start an attack ⚔️
/top n — view the top users by balance
n — the number of users in the top (maximum 50)

🌐 Changing the bot language in your group:
/lang uk — Ukrainian
/lang ru — Russian
/lang en — English

Treasury feature
казна — connect the treasury and check its current balance
казна n — top up the treasury by n GRAM
награда n — pay out a treasury reward for an invite (from 1000 to 2000 GRAM)`
};

// ---------- /start ----------
bot.command('start', (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const isPrivate = ctx.chat.type === 'private';

  ctx.reply(WELCOME_TEXTS[p.lang], {
    parse_mode: 'HTML',
    reply_markup: isPrivate ? menuFor(p.lang) : undefined
  });
});

bot.command('menu', (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const isPrivate = ctx.chat.type === 'private';

  ctx.reply('GRAM', { reply_markup: isPrivate ? menuFor(p.lang) : undefined });
});

// ---------- Профиль ----------
bot.hears(hearsAny(L.profile), (ctx) => sendProfile(ctx));
bot.command('profile', (ctx) => sendProfile(ctx));
bot.command('профиль', (ctx) => sendProfile(ctx));
bot.command('профіль', (ctx) => sendProfile(ctx));

function sendProfile(ctx) {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const lang = p.lang;
  ctx.reply(`${T.profileId[lang]} ${p.id}
${T.balance[lang]} ${p.gramBalance} GRAM
${T.galleons[lang].replace('{n}', p.galleons)}
${T.stats[lang]} ${p.stats}
${T.clan[lang]} ${p.clan}`);
}

// ---------- Политика ----------
bot.hears(hearsAny(L.policy), (ctx) =>
  ctx.reply('https://teletype.in/@prostoyparen10/editor/lif2lkJxgjR')
);

// ---------- Баланс ----------
bot.hears(/^(?:б|баланс|balance)$/i, (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  ctx.reply(
    `${userMention(p)}\n${T.balanceLine[p.lang](`<b>${fmtNum(p.gramBalance)}</b>`)}`,
    { parse_mode: 'HTML' }
  );
});

// ---------- Топ ----------
const TOP_EMPTY = {
  ru: '🏆 Топ пока пуст.',
  uk: '🏆 Топ поки порожній.',
  en: '🏆 The top is empty for now.'
};

bot.hears(/^(?:\/top|\/топ|топ|top)$/i, (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const users = getTop(50);
  if (!users.length) return ctx.reply(TOP_EMPTY[p.lang]);

  const lines = users.map((u, i) => {
    const name = escapeHtml(String(u.name || 'Игрок').slice(0, 24));
    return `${i + 1}. ${name}  ${fmtNum(u.gramBalance)} GRAM`;
  });
  ctx.reply(lines.join('\n'));
});

// ---------- Выдача монет админу ----------
bot.command('giveadmin', (ctx) => {
  const lang = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username).lang;

  if (ctx.from.id !== ADMIN_ID) {
    return ctx.reply(T.noRights[lang]);
  }

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) {
    return ctx.reply(T.giveadminUsage[lang]);
  }
  const amount = parseInt(parts[1], 10);

  if (!amount || amount <= 0) {
    return ctx.reply(T.giveadminBadAmount[lang]);
  }

  const adminProfile = getProfile(ADMIN_ID, ctx.from.first_name, ctx.from.username);
  adminProfile.gramBalance += amount;
  saveData();

  ctx.reply(
    `${userMention(adminProfile)} ${T.giveadminDone[lang](amount)}`,
    { parse_mode: 'HTML' }
  );
});

// ---------- Сброс таймера бонуса (только для владельца) ----------
bot.command('resetbonus', (ctx) => {
  const lang = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username).lang;

  if (ctx.from.id !== ADMIN_ID) {
    return ctx.reply(T.noRights[lang]);
  }

  let targetId = null;
  let targetName = 'Игрок';
  let targetUsername = null;

  const replyMsg = ctx.message.reply_to_message;
  if (replyMsg && replyMsg.from && !replyMsg.from.is_bot) {
    targetId = replyMsg.from.id;
    targetName = replyMsg.from.first_name;
    targetUsername = replyMsg.from.username;
  }

  const parts = ctx.message.text.trim().split(/\s+/);
  if (!targetId && parts.length >= 2) {
    targetId = parts[1];
    if (!data.users[targetId]) {
      return ctx.reply(T.resetbonusPlayerNotFound[lang]);
    }
    targetName = data.users[targetId].name;
    targetUsername = data.users[targetId].username;
  }

  if (!targetId) {
    return ctx.reply(T.resetbonusUsage[lang]);
  }

  const profile = getProfile(targetId, targetName, targetUsername);
  profile.lastBonusAt = 0;
  profile.lastCaptchaAt = 0;
  pendingCaptcha.delete(targetId);
  saveData();

  ctx.reply(
    `${T.resetbonusDone[lang]} ${userMention(profile)}`,
    { parse_mode: 'HTML' }
  );
});

// ---------- Бонус с капчей ----------
bot.hears(hearsAny(L.bonus), async (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const now = Date.now();

  if (now - p.lastBonusAt < BONUS_COOLDOWN_MS) {
    return ctx.reply(T.bonusCooldown[p.lang]);
  }

  // Если код уже отправлен и ещё не истёк — новую картинку не генерируем
  const existing = pendingCaptcha.get(ctx.from.id);
  if (existing && now < existing.expiresAt) {
    return ctx.reply(T.captchaAlreadySent[p.lang]);
  }

  // Защита от частых запросов: новая картинка не чаще, чем раз в 30 секунд
  if (now - (p.lastCaptchaAt || 0) < CAPTCHA_RETRY_MS) {
    return ctx.reply(T.captchaTooOften[p.lang]);
  }
  p.lastCaptchaAt = now;
  saveData();

  await sendCaptcha(ctx, p);
});

// ---------- Кнопка «Новый код» ----------
bot.callbackQuery('captcha_new', async (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const now = Date.now();

  if (now - p.lastBonusAt < BONUS_COOLDOWN_MS) {
    await ctx.answerCallbackQuery({ text: T.bonusCooldown[p.lang] });
    try { await ctx.deleteMessage(); } catch {}
    return;
  }

  if (now - (p.lastCaptchaAt || 0) < CAPTCHA_RETRY_MS) {
    return ctx.answerCallbackQuery({ text: T.captchaTooOften[p.lang] });
  }
  p.lastCaptchaAt = now;
  saveData();

  await ctx.answerCallbackQuery();
  try { await ctx.deleteMessage(); } catch {}
  await sendCaptcha(ctx, p);
});

// ---------- Кнопка «Отменить» ----------
bot.callbackQuery('captcha_cancel', async (ctx) => {
  pendingCaptcha.delete(ctx.from.id);
  await ctx.answerCallbackQuery();
  try { await ctx.deleteMessage(); } catch {}
});

// ---------- Проверка введённого кода капчи ----------
// Важно: если активной капчи нет — обязательно передаём next(),
// чтобы остальные текстовые команды продолжали работать.
bot.on('message:text', (ctx, next) => {
  const pending = pendingCaptcha.get(ctx.from.id);
  if (!pending) return next();

  const text = ctx.message.text.trim().toUpperCase();
  const now = Date.now();

  if (now > pending.expiresAt) {
    pendingCaptcha.delete(ctx.from.id);
    return ctx.reply(T.captchaExpired[p.lang]);
  }

  if (text !== pending.code) {
    return ctx.reply(T.captchaWrong[p.lang]);
  }

  pendingCaptcha.delete(ctx.from.id);

  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const nowMs = Date.now();

  if (nowMs - p.lastBonusAt < BONUS_COOLDOWN_MS) {
    return ctx.reply(T.bonusCooldown[p.lang]);
  }

  p.gramBalance += BONUS_AMOUNT;
  p.lastBonusAt = nowMs;
  saveData();

  ctx.reply(T.bonusDone[p.lang](BONUS_AMOUNT), { parse_mode: 'HTML' });
});

// ---------- Изменить язык ----------
bot.hears(hearsAny(L.changeLang), (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  ctx.reply(T.chooseLang[p.lang], {
    reply_markup: {
      inline_keyboard: [
        [
          { text: 'Українська', callback_data: 'lang_uk' },
          { text: 'English', callback_data: 'lang_en' },
          { text: 'Русский', callback_data: 'lang_ru' }
        ]
      ]
    }
  });
});

// Сохранение выбранного языка и приветствие на нём
bot.callbackQuery(/^(lang_)(uk|en|ru)$/, async (ctx) => {
  const lang = ctx.match[2];
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  p.lang = lang;
  saveData();

  await ctx.answerCallbackQuery();
  await ctx.reply(WELCOME_TEXTS[lang], {
    parse_mode: 'HTML',
    reply_markup: menuFor(lang)
  });
});

// ---------- Чаты ----------
bot.hears(hearsAny(L.chats), (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  ctx.reply(T.chatsText[p.lang]);
});

// ---------- Переводы ----------
// Перевод в ответ на сообщение: п 10 (и опционально комментарий с новой строки)
bot.hears(/^п\s+(\d+)(?:\n([\s\S]+))?$/i, (ctx) => {
  const amount = parseInt(ctx.match[1], 10);
  const comment = ctx.match[2] ? ctx.match[2].trim() : null;
  const replyMsg = ctx.message.reply_to_message;
  const lang = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username).lang;

  if (!replyMsg || !replyMsg.from) {
    return ctx.reply(T.transferReplyNeeded[lang]);
  }
  if (replyMsg.from.is_bot) {
    return ctx.reply(T.transferNoBots[lang]);
  }
  if (replyMsg.from.id === ctx.from.id) {
    return ctx.reply(T.transferNoSelf[lang]);
  }

  doTransfer(ctx, replyMsg.from.id, replyMsg.from.first_name, replyMsg.from.username, amount, comment);
});

// Перевод по ID: п 123456789 10 (и опционально комментарий с новой строки)
bot.hears(/^п\s+(\d+)\s+(\d+)(?:\n([\s\S]+))?$/i, (ctx) => {
  const targetId = ctx.match[1];
  const amount = parseInt(ctx.match[2], 10);
  const comment = ctx.match[3] ? ctx.match[3].trim() : null;
  const lang = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username).lang;

  if (targetId === String(ctx.from.id)) {
    return ctx.reply(T.transferNoSelf[lang]);
  }
  if (!data.users[targetId]) {
    return ctx.reply(T.transferPlayerNotFound[lang]);
  }

  doTransfer(ctx, targetId, data.users[targetId].name, data.users[targetId].username, amount, comment);
});

function doTransfer(ctx, toId, toName, toUsername, amount, comment) {
  const sender = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const receiver = getProfile(toId, toName, toUsername);
  const lang = sender.lang;

  if (!amount || amount <= 0) {
    return ctx.reply(T.transferBadAmount[lang]);
  }
  if (sender.gramBalance < amount) {
    return ctx.reply(T.transferNotEnough[lang](sender.gramBalance));
  }

  sender.gramBalance -= amount;
  receiver.gramBalance += amount;

  addHistory(sender, 'перевод к', displayName(receiver), amount, comment);
  addHistory(receiver, 'перевод от', displayName(sender), amount, comment);

  saveData();

  let text = `${userMention(sender)} ${T.transferDone[lang](amount)} ${userMention(receiver)}`;
  if (comment) {
    text += `\n<blockquote>💬 ${escapeHtml(comment)}</blockquote>`;
  }

  ctx.reply(text, { parse_mode: 'HTML' });
}

// ---------- История ----------
bot.command('история', (ctx) => sendHistory(ctx));
bot.command('історія', (ctx) => sendHistory(ctx));
bot.command('history', (ctx) => sendHistory(ctx));

function sendHistory(ctx) {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const lang = p.lang;

  if (!p.history || p.history.length === 0) {
    return ctx.reply(T.historyEmpty[lang]);
  }

  const lines = p.history.slice(0, 10).map((h) => {
    const typeLabel = (T.historyType[h.type] && T.historyType[h.type][lang]) || h.type;
    let line = `${h.date} — ${typeLabel} ${h.peer}: ${h.amount} GRAM`;
    if (h.comment) line += ` (💬 ${h.comment})`;
    return line;
  });

  ctx.reply(`${T.historyHeader[lang]}\n\n${lines.join('\n')}`);
}

// ---------- Справочник команд ----------
bot.hears(hearsAny(L.commands), (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  ctx.reply(COMMANDS_TEXTS[p.lang]);
});
bot.command('commands', (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  ctx.reply(COMMANDS_TEXTS[p.lang]);
});

// ---------- Заглушки ----------
const stubKeys = ['hogwarts', 'donate', 'tournaments', 'clans'];

for (const key of stubKeys) {
  bot.hears(hearsAny(L[key]), (ctx) => {
    const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
    const name = Object.values(L[key]).find((v) => v === ctx.message.text) || L[key][p.lang];
    ctx.reply(T.underDevelopment[p.lang](name));
  });
}

// ---------- Игры ----------
bot.hears(hearsAny(L.games), (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  ctx.reply(GAMES_TEXTS[p.lang]);
});

// ---------- Джокер ----------
const JOKER_MIN = 5;        // минимальная ставка
const JOKER_MULT = 1.15;    // множитель за каждого джокера
const SKULL_CHANCE = 1 / 3; // шанс черепа на карте

const jokerGames = new Map(); // userId -> игра
const CARD_BACK = '🎴';

const JT = {
  notAmount: `Минимальная ставка ${JOKER_MIN} GRAM`,
  noMoney: '❌ Недостаточно GRAM на балансе.',
  notYours: 'Это не ваша игра.',
  opened: 'Поле уже открыто.',
  started: (name, stake) => `${name}, вы начали игру джокер!\n💰 Ставка: ${fmtNum(stake)} GRAM`,
  restored: (name, stake) => `${name}, игра восстановлена!\n💰 Ставка: ${fmtNum(stake)} GRAM`,
  win: (m, amt) => `💸 Выигрыш: x${m} | ${fmtNum(amt)} GRAM`,
  lost: (name, stake) => `${name}, вы проиграли!\n💰 Ставка: ${fmtNum(stake)} GRAM`,
  take: '💸 Забрать выигрыш',
  taken: (name, amt) => `${name}, вы забрали выигрыш!\n💰 Сумма: ${fmtNum(amt)} GRAM`,
  refunded: (stake) => `❌ Игра отменена. Ставка ${fmtNum(stake)} GRAM возвращена.`
};

function rollCard() {
  return Math.random() < SKULL_CHANCE ? 'skull' : 'joker';
}

function jokerMultText(mult) {
  return mult.toFixed(2).replace('.', ',');
}

function jokerKeyboard(g) {
  const kb = [];
  // вскрытые ряды — мёртвые кнопки, только для вида
  for (const row of g.rows) {
    kb.push(row.map((v) => ({
      text: v === 'joker' ? '🃏' : '💀',
      callback_data: 'jk:seen'
    })));
  }
  if (!g.finished) {
    // текущий ряд — три закрытых поля
    kb.push([0, 1, 2].map((i) => ({
      text: CARD_BACK,
      callback_data: `jk:${g.userId}:pick:${i}`
    })));
    // до первого джокера — красная отмена, после — зелёный забор выигрыша
    if (g.mult > 1) {
      kb.push([{ text: JT.take, callback_data: `jk:${g.userId}:take`, style: 'success' }]);
    } else {
      kb.push([{ text: '❌', callback_data: `jk:${g.userId}:cancel`, style: 'danger' }]);
    }
  }
  return { inline_keyboard: kb };
}

function jokerWinLine(g, forceZero) {
  if (g.mult > 1) {
    return `\n${JT.win(jokerMultText(g.mult), Math.floor(g.stake * g.mult))}`;
  }
  return forceZero ? '\n💸 Выигрыш: x0 | 0 GRAM' : '';
}

function jokerText(g) {
  return JT.started(g.mention, g.stake) + jokerWinLine(g, false);
}

bot.hears(/^(?:джокер|joker)\s+(.+)$/i, async (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const amount = Math.floor(parseFloat(String(ctx.match[1]).replace(',', '.')));

  if (!Number.isFinite(amount) || amount < JOKER_MIN) return ctx.reply(JT.notAmount);
  if (p.gramBalance < amount) return ctx.reply(JT.noMoney);

  // повторный «джокер» — присылаем текущую игру заново
  if (jokerGames.has(p.id)) {
    const old = jokerGames.get(p.id);
    const text = JT.restored(old.mention, old.stake) + jokerWinLine(old, true);
    const msg = await ctx.reply(text, {
      reply_markup: jokerKeyboard(old),
      parse_mode: 'HTML'
    });
    old.chatId = ctx.chat.id;
    old.msgId = msg.message_id; // дальше игра правит новое сообщение, старое остаётся историей
    return;
  }

  p.gramBalance -= amount;
  saveData();

  const g = {
    userId: p.id,
    mention: userMention(p),
    stake: amount,
    mult: 1,
    rows: [],      // вскрытые ряды
    finished: false
  };
  jokerGames.set(p.id, g);

  const msg = await ctx.reply(JT.started(g.mention, amount), {
    reply_markup: jokerKeyboard(g),
    parse_mode: 'HTML'
  });
  g.chatId = ctx.chat.id;
  g.msgId = msg.message_id;
});

bot.callbackQuery('jk:seen', (ctx) => ctx.answerCallbackQuery({ text: JT.opened }));

bot.callbackQuery(/^jk:(\d+):cancel$/, async (ctx) => {
  const uid = Number(ctx.match[1]);
  const g = jokerGames.get(uid);
  if (ctx.from.id !== uid) return ctx.answerCallbackQuery({ text: JT.notYours });
  if (!g || g.finished || g.rows.length > 0) {
    return ctx.answerCallbackQuery({ text: JT.opened });
  }

  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  p.gramBalance += g.stake;
  saveData();
  jokerGames.delete(uid);
  await ctx.editMessageText(JT.refunded(g.stake), {
    reply_markup: { inline_keyboard: [] },
    parse_mode: 'HTML'
  });
  return ctx.answerCallbackQuery();
});

bot.callbackQuery(/^jk:(\d+):take$/, async (ctx) => {
  const uid = Number(ctx.match[1]);
  const g = jokerGames.get(uid);
  if (ctx.from.id !== uid) return ctx.answerCallbackQuery({ text: JT.notYours });
  if (!g || g.finished || g.mult <= 1) {
    return ctx.answerCallbackQuery({ text: JT.opened });
  }

  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const win = Math.floor(g.stake * g.mult);
  p.gramBalance += win;
  saveData();
  g.finished = true;
  jokerGames.delete(uid);

  await ctx.editMessageText(JT.taken(userMention(p), win), {
    reply_markup: jokerKeyboard(g),
    parse_mode: 'HTML'
  });
  return ctx.answerCallbackQuery();
});

bot.callbackQuery(/^jk:(\d+):pick:(\d)$/, async (ctx) => {
  const uid = Number(ctx.match[1]);
  const idx = Number(ctx.match[2]);
  const g = jokerGames.get(uid);
  if (ctx.from.id !== uid) return ctx.answerCallbackQuery({ text: JT.notYours });
  if (!g || g.finished) return ctx.answerCallbackQuery({ text: JT.opened });

  // выпадает карта, на которую нажали; соседние — для антуража
  const picked = rollCard();
  const row = [rollCard(), rollCard(), rollCard()];
  row[idx] = picked;
  g.rows.push(row);

  // череп — ставка сгорает, конец; карты остаются на виду
  if (picked === 'skull') {
    g.finished = true;
    jokerGames.delete(uid);
    await ctx.editMessageText(JT.lost(g.mention, g.stake), {
      reply_markup: jokerKeyboard(g),
      parse_mode: 'HTML'
    });
    return ctx.answerCallbackQuery();
  }

  // джокер — множитель растёт за каждого джокера в ряду
  for (const v of row) if (v === 'joker') g.mult *= JOKER_MULT;

  await ctx.editMessageText(jokerText(g), {
    reply_markup: jokerKeyboard(g),
    parse_mode: 'HTML'
  });
  return ctx.answerCallbackQuery();
});

// ---------- Обработка ошибок ----------
bot.catch((err) => {
  console.error('Ошибка бота:', err.message);
});

// ---------- Рулетка ----------
installRoulette(bot, { saveData, getProfile, addHistory, userMention, escapeHtml });

// ---------- Мины ----------
installMines(bot, { saveData, getProfile, addHistory, userMention });

// ---------- Временный перехватчик file_id (потом удалить) ----------
let fileidMode = false;

bot.command('fileid', (ctx) => {
  fileidMode = true;
  ctx.reply('Режим перехвата включён. Перешли мне гифку — верну file_id.');
});

bot.on(['message:animation', 'message:document', 'message:video'], (ctx) => {
  if (!fileidMode) return; // вне режима — игнорируем медиа
  const m = ctx.message.animation || ctx.message.document || ctx.message.video;
  ctx.reply('FILE_ID: ' + m.file_id);
  fileidMode = false; // выключаемся после первой гифки
});

bot.start();
console.log('Бот запущен');
