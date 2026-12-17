const fs = require('fs');

const DATA_FILE = './data.json';

function loadData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return { users: {} };
  }
}

const data = loadData();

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
      galleons: 0,
      stats: 0,
      clan: '-',
      lang: 'ru',
      lastBonusAt: 0,
      history: []
    };
    saveData();
  }
  if (!data.users[id].history) {
    data.users[id].history = [];
    saveData();
  }
  if (data.users[id].lastBonusAt === undefined) {
    data.users[id].lastBonusAt = 0;
    saveData();
  }
  if (data.users[id].lastCaptchaAt === undefined) {
    data.users[id].lastCaptchaAt = 0;
    saveData();
  }
  if (!data.users[id].lang) {
    data.users[id].lang = 'ru';
    saveData();
  }
  if (name && data.users[id].name !== name) {
    data.users[id].name = name;
    saveData();
  }
  const newUsername = username || null;
  if (data.users[id].username !== newUsername) {
    data.users[id].username = newUsername;
    saveData();
  }
  return data.users[id];
}

function addHistory(profile, type, peer, amount, comment) {
  if (!profile.history) profile.history = [];
  profile.history.unshift({
    type,
    peer,
    amount,
    comment: comment || null,
    date: new Date().toISOString().slice(0, 16).replace('T', ' ')
  });
  if (profile.history.length > 50) profile.history.length = 50;
}

// Топ пользователей по балансу GRAM
function getTop(limit = 50) {
  return Object.values(data.users)
    .filter((p) => p.gramBalance > 0)
    .sort((a, b) => b.gramBalance - a.gramBalance)
    .slice(0, limit);
}

module.exports = { saveData, getProfile, getTop, /* остальное как было */ };
