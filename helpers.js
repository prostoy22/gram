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

module.exports = { escapeHtml, displayName, userMention };
