require('dotenv').config();
const { Bot } = require('grammy');
const fs = require('fs');

const bot = new Bot(process.env.BOT_TOKEN);

// ---------- Хранилище ----------
const DATA_FILE = './data.json';

function loadData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return { users: {} };
  }
}

let data = loadData();

function saveData() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Ошибка сохранения data.json:', e.message);
  }
}

function getProfile(id, name, username) {
  if (!data.users[id]) {
    data.users[id] = {
      name,
      username: username || null,
      id,
      gramBalance: 0,
      galleons: 355,
      stats: 7,
      clan: '-',
      history: []
    };
    saveData();
  }
  if (!data.users[id].history) {
    data.users[id].history = [];
    saveData();
  }
  if (username && data.users[id].username !== username) {
    data.users[id].username = username;
    saveData();
  }
  return data.users[id];
}

function addHistory(profile, type, peer, amount) {
  if (!profile.history) profile.history = [];
  profile.history.unshift({
    type,
    peer,
    amount,
    date: new Date().toISOString().slice(0, 16).replace('T', ' ')
  });
  if (profile.history.length > 50) profile.history.length = 50;
}

// ---------- Помощники для сообщений ----------
function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function displayName(p) {
  return escapeHtml(p.name || 'Игрок');
}

function userMention(p) {
  return `<a href="tg://user?id=${p.id}">${displayName(p)}</a>`;
}

// ---------- Клавиатура ----------
const menu = {
  keyboard: [
    [{ text: 'Профиль' }, { text: '🔮 Хогвартс' }],
    [{ text: '📋 Команды' }, { text: '🛒 Донат' }],
    [{ text: '🏆 Турниры' }],
    [{ text: '💬 Чаты' }, { text: '🏰 Кланы' }],
    [{ text: '🎮 Игры' }, { text: '🎁 Бонус' }],
    [{ text: 'Политика' }, { text: 'Изменить язык' }]
  ],
  resize_keyboard: true,
};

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
bot.hears(/^профиль$/i, (ctx) => sendProfile(ctx));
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

// ---------- Переводы ----------
bot.hears(/^п\s+(\d+)$/i, (ctx) => {
  const amount = parseInt(ctx.match[1], 10);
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

  doTransfer(ctx, replyMsg.from.id, replyMsg.from.first_name, replyMsg.from.username, amount);
});

bot.hears(/^п\s+(\d+)\s+(\d+)$/i, (ctx) => {
  const targetId = ctx.match[1];
  const amount = parseInt(ctx.match[2], 10);

  if (targetId === String(ctx.from.id)) {
    return ctx.reply('❌ Нельзя переводить монеты самому себе.');
  }
  if (!data.users[targetId]) {
    return ctx.reply('❌ Игрок с таким ID не найден.');
  }

  doTransfer(ctx, targetId, data.users[targetId].name, data.users[targetId].username, amount);
});

function doTransfer(ctx, toId, toName, toUsername, amount) {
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

  addHistory(sender, 'перевод к', displayName(receiver), amount);
  addHistory(receiver, 'перевод от', displayName(sender), amount);

  saveData();

  ctx.reply(
    `${userMention(sender)} перевел ${amount} GRAM для ${userMention(receiver)}`,
    { parse_mode: 'HTML' }
  );
}

// ---------- История ----------
bot.command('история', (ctx) => sendHistory(ctx));
bot.command('history', (ctx) => sendHistory(ctx));

function sendHistory(ctx) {
  const p = getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);

  if (!p.history || p.history.length === 0) {
    return ctx.reply('📭 История пуста.');
  }

  const lines = p.history.slice(0, 10).map((h) =>
    `${h.date} — ${h.type} ${h.peer}: ${h.amount} GRAM`
  );

  ctx.reply(`📜 Последние операции:\n\n${lines.join('\n')}`);
}

// ---------- Справочник команд ----------
const COMMANDS_TEXT = `⚡️ <b>Команды GRAM</b>

💰 <b>Финансы</b>
б или баланс — проверка вашего баланса 💰
п сумма — перевод монет в ответ на сообщение пользователя
п id сумма — перевод монет через ID пользователя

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
  '💬 Чаты', '🏰 Кланы', '🎮 Игры', '🎁 Бонус', 'Изменить язык'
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
