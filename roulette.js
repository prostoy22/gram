// ============================================================
// roulette.js — эмулятор рулетки 🎰
// Ставки списываются сразу, при спине возвращается выигрыш.
// «го» — сокращение для «крутить».
// ============================================================

const MIN_BET = 1;
const MAX_BET = 2147483648;
const MAX_ROUND_TOTAL = 2147483648;
const MAX_ROUND_BETS = 100; // максимум ставок (строк) в одном раунде

const SPIN_COOLDOWN_SEC = 8; // задержка между спинами, секунд

const SPIN_GIF_FILE_ID = 'CgACAgQAAyEFAAMBUEaljgACAR1rF7NfEQvs5KsxmzbDnq3nkpVPVwAC2gMAAg6jRFGRSpebHF3rrT0E';

const RED_NUMBERS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);

function numberColor(n) {
  if (n === 0) return 'green';
  return RED_NUMBERS.has(n) ? 'red' : 'black';
}

const COLOR_EMOJI = { red: '🔴', black: '⚫', green: '🟢' };

const RT = {
  historyPick: {
    ru: 'Выберите историю, которую хотите просмотреть',
    uk: 'Виберіть історію, яку хочете переглянути',
    en: 'Choose the history you want to view'
  },
  btnTransfers: { ru: '💸Переводы', uk: '💸Перекази', en: '💸Transfers' },
  btnDuels:     { ru: '⚔️Дуэли',   uk: '⚔️Дуелі',    en: '⚔️Duels' },
  badAmount: {
    u: `❌ Ставка должна быть числом от ${MIN_BET} до ${MAX_BET}.`,
    uk: `❌ Ставка має бути числом від ${MIN_BET} до ${MAX_BET}.`,
    en: `❌ The bet must be between ${MIN_BET} and ${MAX_BET}.`
  },
  fullCover: {
    ru: '❌ Нельзя покрыть все 37 чисел сразу.',
    uk: '❌ Не можна покривати всі 37 чисел одразу.',
    en: '❌ You cannot cover all 37 numbers at once.'
  },
  notEnough: {
    ru: (b) => `❌ Недостаточно средств. Ваш баланс: ${b} GRAM`,
    uk: (b) => `❌ Недостатньо коштів. Ваш баланс: ${b} GRAM`,
    en: (b) => `❌ Not enough funds. Your balance: ${b} GRAM`
  },
  betTaken: {
    ru: (name, label, amount) => `Ставка принята: ${name} ${amount} GRAM на ${label}`,
    uk: (name, label, amount) => `Ставку прийнято: ${name} ${amount} GRAM на ${label}`,
    en: (name, label, amount) => `Bet accepted: ${name} ${amount} GRAM on ${label}`
  },
  betsEmpty: {
    ru: 'Невозможно начать игру без ставок.',
    uk: 'Неможливо почати гру без ставок.',
    en: 'Cannot start the game without bets.'
  },
  betsHeader: {
    ru: 'Ваши ставки в этом раунде:',
    uk: 'Ваші ставки в цьому раунді:',
    en: 'Your bets in this round:'
  },
  betLine: {
    ru: (name, amount, label) => `${name} ${amount} GRAM на ${label}`,
    uk: (name, amount, label) => `${name} ${amount} GRAM на ${label}`,
    en: (name, amount, label) => `${name} ${amount} GRAM on ${label}`
  },
  canceled: {
    ru: (name) => `Ставки отменены ${name}`,
    uk: (name) => `Ставки скасовано ${name}`,
    en: (name) => `Bets canceled ${name}`
  },
  doubleNo: {
    ru: '❌ Нечего удваивать — сначала сделайте ставку.',
    uk: '❌ Немає чого подвоювати — спочатку зробіть ставку.',
    en: '❌ Nothing to double — place a bet first.'
  },
  totalMax: {
    ru: `❌ Суммарные ставки за раунд не могут превышать ${MAX_ROUND_TOTAL} GRAM.`,
    uk: `❌ Сумарні ставки за раунд не можуть перевищувати ${MAX_ROUND_TOTAL} GRAM.`,
    en: `❌ Total bets per round cannot exceed ${MAX_ROUND_TOTAL} GRAM.`
  },
  betsMax: {
    ru: '❌ В одном раунде не больше 100 ставок.',
    uk: '❌ В одному раунді не більше 100 ставок.',
    en: '❌ No more than 100 bets per round.'
  },
  roundMax: {
    ru: 'В одном раунде можно сделать не больше 100 ставок.',
    uk: 'В одному раунді можна зробити не більше 100 ставок.',
    en: 'You can place no more than 100 bets in one round.'
  },
  betsPartial: {
    ru: (x, y) => `Принято ${x} из ${y} ставок.`,
    uk: (x, y) => `Прийнято ${x} з ${y} ставок.`,
    en: (x, y) => `Accepted ${x} of ${y} bets.`
  },
  repeatNo: {
    ru: '❌ Нет предыдущей ставки.',
    uk: '❌ Немає попередньої ставки.',
    en: '❌ No previous bet.'
  },
  noBets: {
    ru: 'Невозможно начать игру без ставок.',
    uk: 'Неможливо почати гру без ставок.',
    en: 'Cannot start the game without bets.'
  },
  resultHeader: {
    ru: (n, e) => `Рулетка: ${n}${e}`,
    uk: (n, e) => `Рулетка: ${n}${e}`,
    en: (n, e) => `Roulette: ${n}${e}`
  },
  winLine: {
    ru: (name, amount, label, win) => `${name} ставка ${amount} GRAM выиграл ${win} на ${label}`,
    uk: (name, amount, label, win) => `${name} ставка ${amount} GRAM виграв ${win} на ${label}`,
    en: (name, amount, label, win) => `${name} bet ${amount} GRAM won ${win} on ${label}`
  },
  netWin: {
    ru: (n) => `Выигрыш: +${n} GRAM`,
    uk: (n) => `Виграш: +${n} GRAM`,
    en: (n) => `Winnings: +${n} GRAM`
  },
  netLose: {
    ru: (n) => `Потеря: -${n} GRAM`,
    uk: (n) => `Втрата: -${n} GRAM`,
    en: (n) => `Loss: -${n} GRAM`
  },
  netZero: {
    ru: 'Итог: 0 GRAM',
    uk: 'Підсумок: 0 GRAM',
    en: 'Result: 0 GRAM'
  },
  cooldown: {
    ru: (s) => `❌ Подождите ${s} сек. перед следующим спином.`,
    uk: (s) => `❌ Зачекайте ${s} сек. перед наступним спіном.`,
    en: (s) => `❌ Wait ${s}s before the next spin.`
  },
  balanceLine: {
    ru: (b) => `Баланс: ${b} GRAM`,
    uk: (b) => `Баланс: ${b} GRAM`,
    en: (b) => `Balance: ${b} GRAM`
  },
  btnRepeat:  { ru: 'Повторить', uk: 'Повторити', en: 'Repeat' },
  btnDouble:  { ru: 'Удвоить',   uk: 'Подвоїти',  en: 'Double' },
  done: {
    ru: (t) => `Готово. В раунде: ${t} GRAM`,
    uk: (t) => `Готово. У раунді: ${t} GRAM`,
    en: (t) => `Done. In round: ${t} GRAM`
  }
};

function installRoulette(bot, deps) {
  const { saveData, getProfile, addHistory, userMention } = deps;

  // Активные раунды: `${chatId}:${userId}` -> { bets: [], last: [] }
  const rounds = new Map();
  const lastSpins = new Map(); // chatId -> время последнего спина (мс)

  function prof(ctx) {
    return getProfile(ctx.from.id, ctx.from.first_name, ctx.from.username);
  }

  function roundKey(chatId, userId) {
    return `${chatId}:${userId}`;
  }

  function getRound(chatId, userId) {
    const key = roundKey(chatId, userId);
    if (!rounds.has(key)) rounds.set(key, { bets: [], last: [] });
    return rounds.get(key);
  }

  function totalOf(round) {
    return round.bets.reduce((s, b) => s + b.amount, 0);
  }

  function betsKeyboard(lang) {
    return {
      inline_keyboard: [[
        { text: RT.btnRepeat[lang], callback_data: 'r_repeat' },
        { text: RT.btnDouble[lang], callback_data: 'r_double' }
      ]]
    };
  }

  function betsListText(p, round) {
    const lines = round.bets.map((b) =>
      RT.betLine[p.lang](userMention(p), b.amount, b.disp)
    );
    return `${RT.betsHeader[p.lang]}\n${lines.join('\n')}`;
  }

  // Разбор одного токена ставки: "красное", "к", "17", "5-10", "odd", "even"
  function parseToken(w) {
    if (['к', 'красное', 'красн', 'red', 'червоне', 'черв'].includes(w)) {
      return { disp: 'RED', k: 18, covers: (n) => numberColor(n) === 'red' };
    }
    if (['ч', 'черное', 'черн', 'чёрное', 'black', 'чорне', 'чорн'].includes(w)) {
      return { disp: 'BLACK', k: 18, covers: (n) => numberColor(n) === 'black' };
    }
    if (['н', 'odd', 'нечет', 'нечёт', 'непарні', 'непарне'].includes(w)) {
      return { disp: 'ODD', k: 18, covers: (n) => n !== 0 && n % 2 === 1 };
    }
    if (['чт', 'чет', 'чёт', 'even', 'четное', 'чётное', 'парні', 'парне'].includes(w)) {
      return { disp: 'EVEN', k: 18, covers: (n) => n !== 0 && n % 2 === 0 };
    }

    const rng = w.match(/^(\d+)-(\d+)$/);
    if (rng) {
      let a = parseInt(rng[1], 10);
      let b = parseInt(rng[2], 10);
      if (a > b) [a, b] = [b, a];
      if (a < 0 || b > 36) return null;
      return { disp: `${a}-${b}`, k: b - a + 1, covers: (n) => n >= a && n <= b };
    }

    if (/^\d+$/.test(w)) {
      const num = parseInt(w, 10);
      if (num > 36) return null;
      return { disp: String(num), k: 1, covers: (n) => n === num };
    }

    return null;
  }

  // Разбор одного токена ставки: "красное", "к", "17", "5-10", "odd", "even"
  function parseToken(w) {
    if (['к', 'красное', 'красн', 'red', 'червоне', 'черв'].includes(w)) {
      return { disp: 'RED', k: 18, covers: (n) => numberColor(n) === 'red' };
    }
    if (['ч', 'черное', 'черн', 'чёрное', 'black', 'чорне', 'чорн'].includes(w)) {
      return { disp: 'BLACK', k: 18, covers: (n) => numberColor(n) === 'black' };
    }
    if (['н', 'odd', 'нечет', 'нечёт', 'непарні', 'непарне'].includes(w)) {
      return { disp: 'ODD', k: 18, covers: (n) => n !== 0 && n % 2 === 1 };
    }
    if (['чт', 'чет', 'чёт', 'even', 'четное', 'чётное', 'парні', 'парне'].includes(w)) {
      return { disp: 'EVEN', k: 18, covers: (n) => n !== 0 && n % 2 === 0 };
    }

    const rng = w.match(/^(\d+)-(\d+)$/);
    if (rng) {
      let a = parseInt(rng[1], 10);
      let b = parseInt(rng[2], 10);
      if (a > b) [a, b] = [b, a];
      if (a < 0 || b > 36) return null;
      return { disp: `${a}-${b}`, k: b - a + 1, covers: (n) => n >= a && n <= b };
    }

    if (/^\d+$/.test(w)) {
      const num = parseInt(w, 10);
      if (num > 36) return null;
      return { disp: String(num), k: 1, covers: (n) => n === num };
    }

    return null;
  }

  // Разбор ставки: "10 красное", "100 17", "50 5-10", "10 1-3 2-5", "20 odd"
  function parseBet(text) {
    const tokens = text.trim().toLowerCase().split(/\s+/);
    if (tokens.length < 2) return null;
    const amount = parseInt(tokens[0], 10);
    if (!/^\d+$/.test(tokens[0]) || Number.isNaN(amount)) return null;

    const parsed = tokens.slice(1).map(parseToken);
    if (parsed.some((b) => !b)) return null; // хоть один токен не ставка — всё сообщение не ставка

    return { amount, bets: parsed };
  }

  // Добавить ставку в раунд: одинаковые (по disp) складываются в одну строку
  function addBet(round, bet) {
    const same = round.bets.find((b) => b.disp === bet.disp);
    if (same) {
      same.amount += bet.amount;
      return same;
    }
    if (round.bets.length >= MAX_ROUND_BETS) return null;
    round.bets.push(bet);
    return bet;
  }

  // Сколько НОВЫХ строк ставок добавит такой набор (повторы не считаются)
  function newBetsCount(round, snapshot) {
    return snapshot.filter((b) => !round.bets.some((x) => x.disp === b.disp)).length;
  }

  // ---------- Приём ставок (сразу списываем монеты) ----------
  bot.hears(/^\d+(?:\s+\S+)+$/i, (ctx, next) => {
    const bet = parseBet(ctx.message.text);
    if (!bet) return next(); // это не ставка — передаём дальше

    const p = prof(ctx);
    const { amount, bets } = bet;

    for (const b of bets) {
      if (b.k >= 37) return ctx.reply(RT.fullCover[p.lang]);
    }
    if (amount < MIN_BET || amount > MAX_BET) {
      return ctx.reply(RT.badAmount[p.lang]);
    }

    const round = getRound(ctx.chat.id, ctx.from.id);

    // Схлопываем одинаковые токены внутри сообщения: label -> суммарная ставка
    const merged = new Map();
    for (const b of bets) {
      const cur = merged.get(b.disp);
      if (cur) cur.amount += amount;
      else merged.set(b.disp, { amount, ...b });
    }

    // Раскладываем по свободным слотам: доливки в существующие ставки
    // слотов не занимают и принимаются всегда, новые — пока есть место
    let slots = MAX_ROUND_BETS - round.bets.length;
    const entries = [...merged.values()];
    const accepted = [];
    let dropped = 0;
    for (const e of entries) {
      if (round.bets.some((x) => x.disp === e.disp)) {
        accepted.push(e); // доливка в уже стоящую ставку
      } else if (slots > 0) {
        accepted.push(e);
        slots--;
      } else {
        dropped++;
      }
    }

    const total = accepted.reduce((s, e) => s + e.amount, 0);
    if (totalOf(round) + total > MAX_ROUND_TOTAL) return ctx.reply(RT.totalMax[p.lang]);
    if (p.gramBalance < total) return ctx.reply(RT.notEnough[p.lang](p.gramBalance));

    p.gramBalance -= total; // списываем только за принятые
    saveData();

    const lines = accepted.map((e) => {
      const placed = addBet(round, e);
      return RT.betTaken[p.lang](userMention(p), placed.disp, placed.amount);
    });

    let text = lines.join('\n');
    if (dropped > 0) {
      if (text) text += '\n\n';
      text += `${RT.betsPartial[p.lang](accepted.length, entries.length)}\n${RT.roundMax[p.lang]}`;
    }
    ctx.reply(text, {
      reply_to_message_id: ctx.message.message_id,
      parse_mode: 'HTML'
    });
  });

  // ---------- Ставки (список) ----------
  bot.hears(/^(?:ставки|bets)$/i, (ctx) => {
    const p = prof(ctx);
    const round = getRound(ctx.chat.id, ctx.from.id);
    if (!round.bets.length) return ctx.reply(RT.betsEmpty[p.lang]);

    ctx.reply(betsListTexnt(p, round), {
      parse_mode: 'HTML',
      reply_markup: betsKeyboard(p.lang)
    });
  });

  // ---------- Отменить (с возвратом денег) ----------
  bot.hears(/^\s*(?:отмена|отменить|отм|cancel|скасувати|скас)\s*$/i, (ctx) => {
    const p = prof(ctx);
    const round = getRound(ctx.chat.id, ctx.from.id);
    const refund = totalOf(round);
    if (refund > 0) p.gramBalance += refund;
    round.bets = [];
    saveData();
    ctx.reply(RT.canceled[p.lang](userMention(p)), {
      reply_to_message_id: ctx.message.message_id,
      parse_mode: 'HTML'
    });
  });

  function doDouble(p, round) {
    // Ставок в раунде нет (после спина) — удваиваем прошлую ставку
    if (!round.bets.length) {
      if (!round.last.length) return { err: RT.doubleNo[p.lang] };

      const snapshot = round.last.map((b) => ({ ...b }));
      const cost = snapshot.reduce((s, b) => s + b.amount, 0);
      if (cost * 2 > MAX_ROUND_TOTAL) return { err: RT.totalMax[p.lang] };
      if (round.bets.length + newBetsCount(round, snapshot) > MAX_ROUND_BETS) {
        return { err: RT.betsMax[p.lang] };
      }
      if (p.gramBalance < cost) return { err: RT.notEnough[p.lang](p.gramBalance) };

      p.gramBalance -= cost;
      snapshot.forEach((b) => addBet(round, b));
      saveData();

      return { msgs: snapshot.map((b) =>
        RT.betTaken[p.lang](userMention(p), round.bets.find((x) => x.disp === b.disp).disp,
          round.bets.find((x) => x.disp === b.disp).amount)) };
    }

    // Ставки есть — второй такой же набор сливается с текущим
    const total = totalOf(round);
    if (total * 2 > MAX_ROUND_TOTAL) return { err: RT.totalMax[p.lang] };
    if (p.gramBalance < total) return { err: RT.notEnough[p.lang](p.gramBalance) };

    p.gramBalance -= total;
    const snapshot = round.bets.map((b) => ({ ...b }));
    snapshot.forEach((b) => addBet(round, b));
    saveData();

    return { msgs: snapshot.map((b) =>
      RT.betTaken[p.lang](userMention(p), b.disp, round.bets.find((x) => x.disp === b.disp).amount)) };
  }

  function doRepeat(p, round) {
    if (!round.last.length) return { err: RT.repeatNo[p.lang] };

    const snapshot = round.last.map((b) => ({ ...b }));
    const cost = snapshot.reduce((s, b) => s + b.amount, 0);

    if (totalOf(round) + cost > MAX_ROUND_TOTAL) return { err: RT.totalMax[p.lang] };
    if (round.bets.length + newBetsCount(round, snapshot) > MAX_ROUND_BETS) {
      return { err: RT.betsMax[p.lang] };
    }
    if (p.gramBalance < cost) return { err: RT.notEnough[p.lang](p.gramBalance) };

    p.gramBalance -= cost;
    snapshot.forEach((b) => addBet(round, b));
    saveData();

    return { msgs: snapshot.map((b) =>
      RT.betTaken[p.lang](userMention(p), b.disp, round.bets.find((x) => x.disp === b.disp).amount)) };
  }

  bot.hears(/^\s*(?:удвоить|подвоїти|double)\s*$/i, async (ctx) => {
    const p = prof(ctx);
    const round = getRound(ctx.chat.id, ctx.from.id);
    const res = doDouble(p, round);
    if (res.err) return ctx.reply(res.err);
    for (const m of res.msgs) {
      await ctx.reply(m, { parse_mode: 'HTML' });
    }
  });

  bot.hears(/^\s*(?:повторить|повторити|repeat)\s*$/i, async (ctx) => {
    const p = prof(ctx);
    const round = getRound(ctx.chat.id, ctx.from.id);
    const res = doRepeat(p, round);
    if (res.err) return ctx.reply(res.err);
    for (const m of res.msgs) {
      await ctx.reply(m, { parse_mode: 'HTML' });
    }
  });

  // ---------- Кнопки Повторить / Удвоить ----------
  bot.callbackQuery('r_repeat', async (ctx) => {
    const p = prof(ctx);
    const chatId = ctx.callbackQuery.message.chat.id;
    const round = getRound(chatId, ctx.from.id);
    const res = doRepeat(p, round);

    if (res.err) return ctx.answerCallbackQuery({ text: res.err });
    await ctx.answerCallbackQuery();

    for (const m of res.msgs) {
      await bot.api.sendMessage(chatId, m, {
        parse_mode: 'HTML',
        reply_parameters: {
          message_id: ctx.callbackQuery.message.message_id,
          allow_sending_without_reply: true
        }
      });
    }
  });

  bot.callbackQuery('r_double', async (ctx) => {
    const p = prof(ctx);
    const chatId = ctx.callbackQuery.message.chat.id;
    const round = getRound(chatId, ctx.from.id);
    const res = doDouble(p, round);

    if (res.err) return ctx.answerCallbackQuery({ text: res.err });
    await ctx.answerCallbackQuery();

    for (const m of res.msgs) {
      await bot.api.sendMessage(chatId, m, {
        parse_mode: 'HTML',
        reply_parameters: {
          message_id: ctx.callbackQuery.message.message_id,
          allow_sending_without_reply: true
        }
      });
    }
  });

  // ---------- Лог ----------
  bot.hears(/^\s*(?:лог|log)\s*$/i, (ctx) => {
    const p = prof(ctx);
    if (!Array.isArray(p.spinLog) || !p.spinLog.length) {
      return ctx.reply('Пусто', {
        reply_to_message_id: ctx.message.message_id
      });
    }
    ctx.reply(p.spinLog.join('\n'), {
      reply_to_message_id: ctx.message.message_id
    });
  });

  // ---------- /история ----------
  bot.hears(/^\/история$/i, (ctx) => {
    const p = prof(ctx);
    ctx.reply(RT.historyPick[p.lang], {
      reply_markup: {
        inline_keyboard: [[
          { text: RT.btnTransfers[p.lang], callback_data: 'h_transfers' },
          { text: RT.btnDuels[p.lang], callback_data: 'h_duels' }
        ]]
      }
    });
  });

  function fmtDate(iso) {
    const [d, t] = iso.split(' ');
    const [y, m, day] = d.split('-');
    return `${day}.${m}.${y} ${t}`;
  }

  // ---------- История: переводы ----------
  bot.callbackQuery('h_transfers', async (ctx) => {
    const p = prof(ctx);
    const list = (p.history || []).filter((h) => h.type.startsWith('перевод'));

    if (!list.length) return ctx.answerCallbackQuery();

    const text = list.map((h) => {
      const who = h.peer || '.';
      const out = h.type.endsWith('к'); // «перевод к» = отправил
      return out
        ? `[${fmtDate(h.date)}] ➖ ${h.amount} ▶️ ${who}`
        : `[${fmtDate(h.date)}] ➕ ${h.amount} ◀️ ${who}`;
    }).join('\n');

    await ctx.answerCallbackQuery();
    await bot.api.sendMessage(ctx.callbackQuery.message.chat.id, text);
  });

  // ---------- История: дуэли (заглушка до появления дуэлей) ----------
  bot.callbackQuery('h_duels', (ctx) => ctx.answerCallbackQuery());

  // ---------- Крутить (и «го») ----------
  bot.hears(/^\s*(?:крутить|крутити|spin|го|go)\s*$/i, async (ctx) => {
    const p = prof(ctx);
    const round = getRound(ctx.chat.id, ctx.from.id);
    if (!round.bets.length) return ctx.reply(RT.noBets[p.lang]);

    // Кулдаун на спин — общий для всего чата
    const now = Date.now();
    const last = lastSpins.get(ctx.chat.id) || 0;
    const left = Math.ceil((last + SPIN_COOLDOWN_SEC * 1000 - now) / 1000);
    if (left > 0) {
      return ctx.reply(RT.cooldown[p.lang](left), {
        reply_to_message_id: ctx.message.message_id
      });
    }
    lastSpins.set(ctx.chat.id, now);

    const total = totalOf(round);

    // Розыгрыш: 0..36
    const n = Math.floor(Math.random() * 37);
    const color = numberColor(n);
    const emoji = COLOR_EMOJI[color];
    if (!Array.isArray(p.spinLog)) p.spinLog = [];
    p.spinLog.unshift(`${n}${emoji}`);
    if (p.spinLog.length > 10) p.spinLog.length = 10;

    // Выплаты (ставки уже списаны при приёме)
    let returned = 0;
    const betLines = [];
    const winLines = [];

    for (const b of round.bets) {
      betLines.push(RT.betLine[p.lang](userMention(p), b.amount, b.disp));
      if (b.covers(n)) {
        const win = Math.round(b.amount * (36 / b.k));
        returned += win;
        winLines.push(RT.winLine[p.lang](userMention(p), b.amount, b.disp, win));
      }
    }

    p.gramBalance += returned;

    // Запоминаем ставки для «Повторить», очищаем раунд
    round.last = round.bets.map((b) => ({ ...b }));
    round.bets = [];

    const net = returned - total;
    addHistory(p, 'рулетка', '🎰 Рулетка', Math.abs(net));
    saveData();

    let text = RT.resultHeader[p.lang](n, emoji) + '\n';
    text += betLines.join('\n');
    if (winLines.length) text += '\n\n' + winLines.join('\n');

    // Гифка на 3 секунды, потом результат
    const chatId = ctx.chat.id;
    if (SPIN_GIF_FILE_ID && !SPIN_GIF_FILE_ID.startsWith('СЮДА')) {
      try {
        const gif = await bot.api.sendAnimation(chatId, SPIN_GIF_FILE_ID);
        setTimeout(async () => {
          try {
            await bot.api.deleteMessage(chatId, gif.message_id);
          } catch (e) {
            console.log('Не удалось удалить гифку:', e.description || e.message);
          }
          try {
            await bot.api.sendMessage(chatId, text, {
              parse_mode: 'HTML',
              reply_markup: betsKeyboard(p.lang)
            });
          } catch (e) {
            console.log('Не удалось отправить результат:', e.description || e.message);
          }
        }, 3000);
      } catch (e) {
        console.log('Не удалось отправить гифку:', e.description || e.message);
        ctx.reply(text, {
          parse_mode: 'HTML',
          reply_markup: betsKeyboard(p.lang)
        });
      }
    } else {
      ctx.reply(text, {
        parse_mode: 'HTML',
        reply_markup: betsKeyboard(p.lang)
      });
    }
  });
}

module.exports = { installRoulette };
