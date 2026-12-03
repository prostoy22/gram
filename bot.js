require('dotenv').config();
const { Bot, InputFile } = require('grammy');

const { BONUS_AMOUNT, BONUS_COOLDOWN_MS, CAPTCHA_TTL_MS, ADMIN_ID } = require('./config');
const { data, saveData, getProfile, addHistory } = require('./data');
const { escapeHtml, displayName, userMention } = require('./helpers');
const { generateCode, generateCaptchaImage } = require('./captcha');

const bot = new Bot(process.env.BOT_TOKEN);

const CAPTCHA_RETRY_MS = 30 * 1000; // минимальная задержка между запросами новой картинки

// ---------- Капча для бонуса ----------
const pendingCaptcha = new Map(); // userId -> { code, expiresAt }

// ---------- Клавиатура ----------
const menu = {
  keyboard: [
    [{ text: '👤 Профиль' }, { text: '🔮 Хогвартс' }],
    [{ text: '📋 Команды' }, { text: '🛒 Донат' }],
    [{ text: '🏆 Турниры' }],
    [{ text: '💬 Чаты' }, { text: '🏰 Кланы' }],
    [{ text: '🎮 Игры' }, { text: '🎁 Бонус' }],
    [{ text: 'Политика' }, { text: 'Изменить язык' }]
  ],
  resize_keyboard: true,
};

// Кнопки под картинкой-капчей
const captchaKeyboard = {
  inline_keyboard: [
    [
      { text: '🔄 Новый код', callback_data: 'captcha_new' },
      { text: '❌ Отменить', callback_data: 'captcha_cancel' }
    ]
  ]
};

// ---------- Отправка капчи ----------
async function sendCaptcha(ctx, p) {
  const now = Date.now();
  const code = generateCode();
  pendingCaptcha.set(p.id, { code, expiresAt: now + CAPTCHA_TTL_MS });

  const img = generateCaptchaImage(code);
  await ctx.replyWithPhoto(new InputFile(img, 'captcha.png'), {
    caption: 'Введите код с картинки:',
    reply_markup: captchaKeyboard
  });
}

// ---------- /start ----------
bot.command('start', (ctx) =>
  ctx.reply(
    `👋 <b>Добро пожаловать</b>!

<b>GRAM</b> — это развлекательный бот для вашего чата:

• ⚔️ Создание собственного клана
• 🏆 Участие в турнирах
• 🎮 Мини-игры
• 🤺 Дуэли

Запуская бота, вы автоматически соглашаетесь с условиями использования.

Добавить бота в <a href="https://t.me/${process.env.BOT_USERNAME}?startgroup=true">чат</a>`,
    { parse_mode: 'HTML', reply_markup: menu }
  )
);

bot.command('menu', (ctx) => ctx.reply('Меню:', { reply_markup: menu }));

// ---------- Профиль ----------
bot.hears(/^(?:👤 )?профиль$/i, (ctx) => sendProfile(ctx));
bot.command('profile', (ctx) => sendProfile(ctx));

function sendProfile(ctx) {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  ctx.reply(`🆔 ${p.id}
💰 Баланс: ${p.gramBalance} GRAM
🪙 ${p.galleons} галеонов
Характеристики: ${p.stats}
🏰 Клан: ${p.clan}`);
}

// ---------- Политика ----------
bot.hears(/^политика$/i, (ctx) =>
  ctx.reply('https://teletype.in/@prostoyparen10/editor/lif2lkJxgjR')
);

// ---------- Баланс ----------
bot.hears(/^(?:б|баланс)$/i, (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  ctx.reply(
    `${userMention(p)}\n💰 Баланс: ${p.gramBalance} GRAM`,
    { parse_mode: 'HTML' }
  );
});

// ---------- Выдача монет админу ----------
bot.command('giveadmin', (ctx) => {
  if (ctx.from.id !== ADMIN_ID) {
    return ctx.reply('❌ У вас нет прав');
  }

  const parts = ctx.message.text.trim().split(/\s+/);
  if (parts.length < 2) {
    return ctx.reply('❌ Укажите положительное число монет после команды, например: /giveadmin 10');
  }
  const amount = parseInt(parts[1], 10);

  if (!amount || amount <= 0) {
    return ctx.reply('❌ Сумма должна быть положительным числом. Пример: /giveadmin 10');
  }

  const adminProfile = getProfile(ADMIN_ID, ctx.from.first_name, ctx.from.username);
  adminProfile.gramBalance += amount;
  saveData();

  ctx.reply(
    `${userMention(adminProfile)} получил ${amount} GRAM от системы`,
    { parse_mode: 'HTML' }
  );
});

// ---------- Сброс таймера бонуса (только для владельца) ----------
// Варианты: /resetbonus (в ответ на сообщение игрока) или /resetbonus 123456789
bot.command('resetbonus', (ctx) => {
  if (ctx.from.id !== ADMIN_ID) {
    return ctx.reply('❌ У вас нет прав');
  }

  let targetId = null;
  let targetName = 'Игрок';
  let targetUsername = null;

  // Вариант 1: команда в ответ на сообщение игрока
  const replyMsg = ctx.message.reply_to_message;
  if (replyMsg && replyMsg.from && !replyMsg.from.is_bot) {
    targetId = replyMsg.from.id;
    targetName = replyMsg.from.first_name;
    targetUsername = replyMsg.from.username;
  }

  // Вариант 2: ID в аргументе команды
  const parts = ctx.message.text.trim().split(/\s+/);
  if (!targetId && parts.length >= 2) {
    targetId = parts[1];
    if (!data.users[targetId]) {
      return ctx.reply('❌ Игрок с таким ID не найден.');
    }
    targetName = data.users[targetId].name;
    targetUsername = data.users[targetId].username;
  }

  if (!targetId) {
    return ctx.reply('❌ Ответьте командой на сообщение игрока или укажите его ID: /resetbonus 123456789');
  }

  const profile = getProfile(targetId, targetName, targetUsername);
  profile.lastBonusAt = 0;
  profile.lastCaptchaAt = 0;
  pendingCaptcha.delete(targetId);
  saveData();

  ctx.reply(
    `✅ Таймер бонуса сброшен для ${userMention(profile)}`,
    { parse_mode: 'HTML' }
  );
});


// ---------- Бонус с картинкой-капчей ----------
bot.hears('🎁 Бонус', async (ctx) => {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const now = Date.now();

  if (now - p.lastBonusAt < BONUS_COOLDOWN_MS) {
    return ctx.reply('Бонус пока недоступен. Попробуйте позже.');
  }

  // Если код уже отправлен и ещё не истёк — новую картинку не генерируем
  const existing = pendingCaptcha.get(ctx.from.id);
  if (existing && now < existing.expiresAt) {
    return ctx.reply('Введите код с картинки, который уже отправлен.');
  }

  // Защита от частых запросов: новая картинка не чаще, чем раз в 30 секунд
  if (now - (p.lastCaptchaAt || 0) < CAPTCHA_RETRY_MS) {
    return ctx.reply('Слишком часто. Подождите немного и попробуйте снова.');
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
    await ctx.answerCallbackQuery({ text: 'Бонус пока недоступен' });
    try { await ctx.deleteMessage(); } catch {}
    return;
  }

  if (now - (p.lastCaptchaAt || 0) < CAPTCHA_RETRY_MS) {
    return ctx.answerCallbackQuery({ text: 'Слишком часто. Подождите немного' });
  }
  p.lastCaptchaAt = now;
  saveData();

  await ctx.answerCallbackQuery('Новый код сгенерирован');
  try { await ctx.deleteMessage(); } catch {}
  await sendCaptcha(ctx, p);
});

// ---------- Кнопка «Отменить» ----------
bot.callbackQuery('captcha_cancel', async (ctx) => {
  pendingCaptcha.delete(ctx.from.id);
  await ctx.answerCallbackQuery('Отменено');
  try { await ctx.deleteMessage(); } catch {}
});

// Проверка введённого кода
bot.on('message:text', (ctx, next) => {
  const pending = pendingCaptcha.get(ctx.from.id);
  if (!pending) return next();

  const text = ctx.message.text.trim().toUpperCase();
  const now = Date.now();

  if (now > pending.expiresAt) {
    pendingCaptcha.delete(ctx.from.id);
    return ctx.reply('Время на ввод кода истекло. Нажмите «🎁 Бонус» ещё раз.');
  }

  if (text !== pending.code) {
    return ctx.reply('Неверный код. Нажмите «🎁 Бонус» и попробуйте ещё раз.');
  }

  pendingCaptcha.delete(ctx.from.id);

  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const nowMs = Date.now();

  if (nowMs - p.lastBonusAt < BONUS_COOLDOWN_MS) {
    return ctx.reply('Бонус пока недоступен. Попробуйте позже.');
  }

  p.gramBalance += BONUS_AMOUNT;
  p.lastBonusAt = nowMs;
  saveData();

  ctx.reply(
    `Вам начислено: <b>${BONUS_AMOUNT} GRAM</b>\n\nСледующий бонус будет доступен через 6:00`,
    { parse_mode: 'HTML' }
  );
});

// ---------- Переводы ----------
// Перевод в ответ на сообщение: п 10 (и опционально комментарий с новой строки)
bot.hears(/^п\s+(\d+)(?:\n([\s\S]+))?$/i, (ctx) => {
  const amount = parseInt(ctx.match[1], 10);
  const comment = ctx.match[2] ? ctx.match[2].trim() : null;
  const replyMsg = ctx.message.reply_to_message;

  if (!replyMsg || !replyMsg.from) {
    return ctx.reply('❌ Ответьте этой командой на сообщение получателя.');
  }
  if (replyMsg.from.is_bot) {
    return ctx.reply('❌ Нельзя переводить монеты ботам.');
  }
  if (replyMsg.from.id === ctx.from.id) {
    return ctx.reply('❌ Нельзя переводить монеты самому себе.');
  }

  doTransfer(ctx, replyMsg.from.id, replyMsg.from.first_name, replyMsg.from.username, amount, comment);
});

// Перевод по ID: п 123456789 10 (и опционально комментарий с новой строки)
bot.hears(/^п\s+(\d+)\s+(\d+)(?:\n([\s\S]+))?$/i, (ctx) => {
  const targetId = ctx.match[1];
  const amount = parseInt(ctx.match[2], 10);
  const comment = ctx.match[3] ? ctx.match[3].trim() : null;

  if (targetId === String(ctx.from.id)) {
    return ctx.reply('❌ Нельзя переводить монеты самому себе.');
  }
  if (!data.users[targetId]) {
    return ctx.reply('❌ Игрок с таким ID не найден.');
  }

  doTransfer(ctx, targetId, data.users[targetId].name, data.users[targetId].username, amount, comment);
});

function doTransfer(ctx, toId, toName, toUsername, amount, comment) {
  const sender = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  const receiver = getProfile(toId, toName, toUsername);

  if (!amount || amount <= 0) {
    return ctx.reply('❌ Сумма должна быть положительным числом.');
  }
  if (sender.gramBalance < amount) {
    return ctx.reply(`❌ Недостаточно средств. Ваш баланс: ${sender.gramBalance} GRAM`);
  }

  sender.gramBalance -= amount;
  receiver.gramBalance += amount;

  addHistory(sender, 'перевод к', displayName(receiver), amount, comment);
  addHistory(receiver, 'перевод от', displayName(sender), amount, comment);

  saveData();

  let text = `${userMention(sender)} перевел ${amount} GRAM для ${userMention(receiver)}`;
  if (comment) {
    text += `\n<blockquote>💬 ${escapeHtml(comment)}</blockquote>`;
  }

  ctx.reply(text, { parse_mode: 'HTML' });
}

// ---------- История ----------
bot.command('история', (ctx) => sendHistory(ctx));
bot.command('history', (ctx) => sendHistory(ctx));

function sendHistory(ctx) {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);

  if (!p.history || p.history.length === 0) {
    return ctx.reply('📭 История пуста.');
  }

  const lines = p.history.slice(0, 10).map((h) => {
    let line = `${h.date} — ${h.type} ${h.peer}: ${h.amount} GRAM`;
    if (h.comment) line += ` (💬 ${h.comment})`;
    return line;
  });

  ctx.reply(`📜 Последние операции:\n\n${lines.join('\n')}`);
}

// ---------- Справочник команд ----------
const COMMANDS_TEXT = `⚡️ <b>Команды GRAM</b>

💰 <b>Финансы</b>
б или баланс — проверка вашего баланса 💰
п сумма — перевод монет в ответ на сообщение пользователя
п id сумма — перевод монет через ID пользователя
Комментарий к переводу — напишите его на следующей строке после команды:

п 10
Привет

🎁 <b>Бонус</b>
Кнопка «🎁 Бонус» — раз в 6 часов после проверки «Я не робот» начисляется ${BONUS_AMOUNT} GRAM

/giveadmin N — выдать N монет админу (только для владельца)

👤 <b>Профиль</b>
/профиль — просмотр вашего профиля
/история — просмотр истории переводов и дуэлей

⚔️ <b>Дуэли</b>
/дуэль — вызывает подбор соперника для дуэли в чате
Напишите «дуэль» в ответ на сообщение любого участника, чтобы начать атаку ⚔️

🏆 <b>Топ</b>
/top n — просмотр топа пользователей по балансу
n — количество пользователей в топе (максимум 50)

🌐 <b>Смена языка бота в вашей группе</b>
/lang uk — украинский язык
/lang ru — русский язык
/lang en — английский язык

🏦 <b>Функция казна</b>
казна — подключение казны и проверка текущего баланса
казна n — пополнение казны на n GRAM
награда n — выдача вознаграждения из казны за приглашение (сумма — от 1000 до 2000 GRAM)`;

bot.hears('📋 Команды', (ctx) => ctx.reply(COMMANDS_TEXT, { parse_mode: 'HTML' }));
bot.command('commands', (ctx) => ctx.reply(COMMANDS_TEXT, { parse_mode: 'HTML' }));

// ---------- Заглушки ----------
const stubs = [
  '🔮 Хогвартс', '🛒 Донат', '🏆 Турниры',
  '💬 Чаты', '🏰 Кланы', '🎮 Игры', 'Изменить язык'
];

for (const title of stubs) {
  bot.hears(title, (ctx) =>
    ctx.reply(`"${title}" — раздел в разработке 🔧`)
  );
}

// ---------- Обработка ошибок ----------
bot.catch((err) => {
  console.error('Ошибка бота:', err.message);
});

bot.start();
console.log('Бот запущен');
