// ============================================================
// mines.js — игра «Мины» 💣
// Поле 5×5, 6 мин. Команда: «Мины <сумма>».
// Ставка списывается сразу, выигрыш — только по кнопке «Забрать».
// ============================================================

const MIN_BET = 5;
const MAX_BET = 2147483648;
const SIZE = 5;
const CELLS = SIZE * SIZE; // 25
const MINES = 6;           // мин на поле
const EDGE = 0.97;         // ~3% преимущества бота (даёт x1,28 на первом шаге)

const MT = {
  badAmount: {
    ru: `❌ Ставка должна быть числом от ${MIN_BET} до ${MAX_BET}.`,
    uk: `❌ Ставка має бути числом від ${MIN_BET} до ${MAX_BET}.`,
    en: `❌ The bet must be between ${MIN_BET} and ${MAX_BET}.`
  },
  notEnough: {
    ru: (b) => `❌ Недостаточно средств. Ваш баланс: ${b} GRAM`,
    uk: (b) => `❌ Недостатньо коштів. Ваш баланс: ${b} GRAM`,
    en: (b) => `❌ Not enough funds. Your balance: ${b} GRAM`
  },
  busy: {
    ru: '❌ У вас уже идёт игра в мины.',
    uk: '❌ У вас уже триває гра в міни.',
    en: '❌ You already have a mines game running.'
  },
  started: {
    ru: (name, bet) => `${name}, вы начали игру минное поле!\n💰 Ставка: ${bet} GRAM`,
    uk: (name, bet) => `${name}, ви почали гру мінне поле!\n💰 Ставка: ${bet} GRAM`,
    en: (name, bet) => `${name}, you started a mines game!\n💰 Bet: ${bet} GRAM`
  },
  winLine: {
    ru: (x, w) => `💵 Выигрыш: x${x} | ${w} GRAM`,
    uk: (x, w) => `💵 Виграш: x${x} | ${w} GRAM`,
    en: (x, w) => `💵 Winnings: x${x} | ${w} GRAM`
  },
  boom: {
    ru: (name) => `${name}, игра завершена!\n💵 Вы проиграли`,
    uk: (name) => `${name}, гра завершена!\n💵 Ви програли`,
    en: (name) => `${name}, game over!\n💵 You lost`
  },
  cashout: {
    ru: (name, amount) => `${name}, вы забрали выигрыш!\n💰 Сумма: ${amount} GRAM`,
    uk: (name, amount) => `${name}, ви забрали виграш!\n💰 Сума: ${amount} GRAM`,
    en: (name, amount) => `${name}, you cashed out!\n💰 Amount: ${amount} GRAM`
  },
  refund: {
    ru: (name, amount) => `${name}, игра прервана.\n💰 Возврат: ${amount} GRAM`,
    uk: (name, amount) => `${name}, гру перервано.\n💰 Повернення: ${amount} GRAM`,
    en: (name, amount) => `${name}, game aborted.\n💰 Refund: ${amount} GRAM`
  },
  jackpot: {
    ru: (name, amount) => `${name}, вы вскрыли всё безопасное поле!\n💰 Сумма: ${amount} GRAM`,
    uk: (name, amount) => `${name}, ви розкрили все безпечне поле!\n💰 Сума: ${amount} GRAM`,
    en: (name, amount) => `${name}, you cleared the whole field!\n💰 Amount: ${amount} GRAM`
  },
  notYours: {
    ru: '❌ Это не ваша игра.',
    uk: '❌ Це не ваша гра.',
    en: '❌ This is not your game.'
  }
};

// Множитель после open вскрытых клеток: честная вероятность * EDGE
function multFor(opened) {
  let m = EDGE;
  for (let i = 0; i < opened; i++) m *= (CELLS - i) / (CELLS - MINES - i);
  return m;
}

function fmtMult(m) {
  return m.toFixed(2).replace('.', ',');
}

function installMines(bot, deps) {
  const { saveData, getProfile, addHistory, userMention } = deps;

  // Активные игры: `${chatId}:${userId}` -> { bet, mines, opened, msgId, ... }
  const games = new Map();

  function prof(ctx) {
    return getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  }

  function keyOf(chatId, userId) {
    return `${chatId}:${userId}`;
  }

  // Клавиатура во время игры: '?' / пустая клетка, снизу — забрать
  function fieldKeyboard(game) {
    const rows = [];
    for (let r = 0; r < SIZE; r++) {
      const row = [];
      for (let c = 0; c < SIZE; c++) {
        const idx = r * SIZE + c;
        const text = game.opened.has(idx) ? '\u200B' : '❓';
        row.push({ text, callback_data: `mn_o:${idx}` });
      }
      rows.push(row);
    }
    const win = Math.floor(game.bet * multFor(game.opened.size));
    const cash = game.opened.size
      ? { text: `💸 Забрать x${fmtMult(multFor(game.opened.size))} | ${win} GRAM`,
          callback_data: 'mn_c', style: 'success' }
      : { text: '❌', callback_data: 'mn_c', style: 'danger' };
    rows.push([cash]);
    return { inline_keyboard: rows };
  }

  // Итоговое поле после конца игры: мины видны, нажимать не на что
  function finalKeyboard(game) {
    const rows = [];
    for (let r = 0; r < SIZE; r++) {
      const row = [];
      for (let c = 0; c < SIZE; c++) {
        const idx = r * SIZE + c;
        row.push({ text: game.mines.has(idx) ? '💣' : '\u200B', callback_data: 'mn_x' });
      }
      rows.push(row);
    }
    return { inline_keyboard: rows };
  }

  async function endGame(game, key, text) {
    games.delete(key);
    try {
      await bot.api.editMessageText(game.chatId, game.msgId, text, {
        parse_mode: 'HTML',
        reply_markup: finalKeyboard(game)
      });
    } catch (e) {
      console.log('Не удалось обновить поле мин:', e.description || e.message);
    }
  }

  // ---------- Начало игры ----------
  bot.hears(/^\s*(?:мины|минное поле|mines)\s+(\d+)\s*$/i, async (ctx) => {
    const p = prof(ctx);
    const bet = parseInt(ctx.match[1], 10);
    if (!Number.isInteger(bet) || bet < MIN_BET || bet > MAX_BET) {
      return ctx.reply(MT.badAmount[p.lang]);
    }
    const key = keyOf(ctx.chat.id, ctx.from.id);
    if (games.has(key)) return ctx.reply(MT.busy[p.lang]);
    if (p.gramBalance < bet) return ctx.reply(MT.notEnough[p.lang](p.gramBalance));

    p.gramBalance -= bet;
    saveData();

    const mines = new Set();
    while (mines.size < MINES) mines.add(Math.floor(Math.random() * CELLS));

    const game = {
      bet, mines, opened: new Set(),
      userId: ctx.from.id, chatId: ctx.chat.id, lang: p.lang
    };

    const msg = await ctx.reply(MT.started[p.lang](userMention(p), bet), {
      parse_mode: 'HTML',
      reply_markup: fieldKeyboard(game)
    });
    game.msgId = msg.message_id;
    games.set(key, game);
  });

  // ---------- Открыть клетку ----------
  bot.callbackQuery(/^mn_o:(\d+)$/, async (ctx) => {
    const idx = parseInt(ctx.match[1], 10);
    const chatId = ctx.callbackQuery.message.chat.id;
    const key = keyOf(chatId, ctx.from.id);
    const game = games.get(key);
    const p = prof(ctx);

    if (!game || game.userId !== ctx.from.id) {
      return ctx.answerCallbackQuery({ text: MT.notYours[p.lang] });
    }
    if (game.opened.has(idx)) return ctx.answerCallbackQuery();

    // Мина — конец игры, ставка уже списана
    if (game.mines.has(idx)) {
      addHistory(p, 'мины', '💣 Мины', game.bet);
      saveData();
      await ctx.answerCallbackQuery();
      return endGame(game, key, MT.boom[p.lang](userMention(p), game.bet));
    }

    game.opened.add(idx);
    saveData();
    await ctx.answerCallbackQuery();

    // Все безопасные клетки вскрыты — максимальный выигрыш
    if (game.opened.size === CELLS - MINES) {
      const win = Math.floor(game.bet * multFor(game.opened.size));
      p.gramBalance += win;
      addHistory(p, 'мины', '💣 Мины', win);
      saveData();
      return endGame(game, key, MT.jackpot[p.lang](userMention(p), win));
    }

    const win = Math.floor(game.bet * multFor(game.opened.size));
    const text = MT.started[p.lang](userMention(p), game.bet) + '\n' +
      MT.winLine[p.lang](fmtMult(multFor(game.opened.size)), win);
    try {
      await bot.api.editMessageText(game.chatId, game.msgId, text, {
        parse_mode: 'HTML',
        reply_markup: fieldKeyboard(game)
      });
    } catch (e) {
      console.log('Не удалось обновить поле мин:', e.description || e.message);
    }
  });

  // ---------- Забрать (выигрыш или возврат до первого вскрытия) ----------
  bot.callbackQuery('mn_c', async (ctx) => {
    const chatId = ctx.callbackQuery.message.chat.id;
    const key = keyOf(chatId, ctx.from.id);
    const game = games.get(key);
    const p = prof(ctx);

    if (!game || game.userId !== ctx.from.id) {
      return ctx.answerCallbackQuery({ text: MT.notYours[p.lang] });
    }
    await ctx.answerCallbackQuery();

    const win = Math.floor(game.bet * multFor(game.opened.size));
    p.gramBalance += win;
    addHistory(p, 'мины', '💣 Мины', win);
    saveData();

    const text = game.opened.size
      ? MT.cashout[p.lang](userMention(p), win)
      : MT.refund[p.lang](userMention(p), win);
    return endGame(game, key, text);
  });

  // Пустые клетки итогового поля — просто гасим нажатие
  bot.callbackQuery('mn_x', (ctx) => ctx.answerCallbackQuery());
}

module.exports = { installMines };
