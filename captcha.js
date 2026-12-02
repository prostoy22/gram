const zlib = require('zlib');

// ============================================================
// Генерация PNG-капчи без внешних библиотек (только встроенный zlib)
// ============================================================

// --- шрифт 5x7 ---
const FONT = {
  '0': ['01110','10001','10011','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00110','01000','10000','11111'],
  '3': ['11111','00010','00100','00010','00001','10001','01110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['00110','01000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00010','01100'],
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'B': ['11110','10001','10001','11110','10001','10001','11110'],
  'C': ['01110','10001','10000','10000','10000','10001','01110'],
  'D': ['11100','10010','10001','10001','10001','10010','11100'],
  'E': ['11111','10000','10000','11110','10000','10000','11111'],
  'F': ['11111','10000','10000','11110','10000','10000','10000'],
  'G': ['01110','10001','10000','10111','10001','10001','01111'],
  'H': ['10001','10001','10001','11111','10001','10001','10001'],
  'J': ['00111','00010','00010','00010','00010','10010','01100'],
  'K': ['10001','10010','10100','11000','10100','10010','10001'],
  'L': ['10000','10000','10000','10000','10000','10000','11111'],
  'M': ['10001','11011','10101','10101','10001','10001','10001'],
  'N': ['10001','11001','10101','10011','10001','10001','10001'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  'Q': ['01110','10001','10001','10001','10101','10010','01101'],
  'R': ['11110','10001','10001','11110','10100','10010','10001'],
  'S': ['01111','10000','10000','01110','00001','00001','11110'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'U': ['10001','10001','10001','10001','10001','10001','01110'],
  'V': ['10001','10001','10001','10001','10001','01010','00100'],
  'W': ['10001','10001','10001','10101','10101','10101','01010'],
  'X': ['10001','10001','01010','00100','01010','10001','10001'],
  'Y': ['10001','10001','01010','00100','00100','00100','00100'],
  'Z': ['11111','00001','00010','00100','01000','10000','11111']
};

// --- CRC32 для PNG ---
function crc32(buf) {
  if (!crc32.table) {
    crc32.table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      crc32.table[n] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc = crc32.table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, pixels) {
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;   // бит на канал
  ihdr[9] = 2;   // цветовой тип: RGB
  const raw = Buffer.alloc((width * 3 + 1) * height);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    raw[pos++] = 0; // фильтр строки: none
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      raw[pos++] = pixels[i];
      raw[pos++] = pixels[i + 1];
      raw[pos++] = pixels[i + 2];
    }
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function generateCaptchaImage(code) {
  const scale = 4;
  const glyphW = 5 * scale;
  const glyphH = 7 * scale;
  const spacing = 3 * scale;
  const marginX = 6 * scale;
  const marginY = 5 * scale;
  const width = marginX * 2 + code.length * glyphW + (code.length - 1) * spacing;
  const height = glyphH + marginY * 2;

  const pixels = new Uint8Array(width * height * 3).fill(255);

  const setPixel = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 3;
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
  };

  // шумовой фон — серые точки
  for (let i = 0; i < width * height * 0.08; i++) {
    const x = Math.floor(Math.random() * width);
    const y = Math.floor(Math.random() * height);
    const v = 170 + Math.floor(Math.random() * 60);
    setPixel(x, y, v, v, v);
  }

  // случайные мешающие линии
  const drawLine = (x1, y1, x2, y2, r, g, b) => {
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1;
    const sy = y1 < y2 ? 1 : -1;
    let err = dx - dy;
    let x = x1, y = y1;
    while (true) {
      setPixel(x, y, r, g, b);
      if (x === x2 && y === y2) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  };

  for (let i = 0; i < 3; i++) {
    const v = 140 + Math.floor(Math.random() * 60);
    drawLine(
      Math.floor(Math.random() * width),
      Math.floor(Math.random() * height),
      Math.floor(Math.random() * width),
      Math.floor(Math.random() * height),
      v, v, v
    );
  }

  // символы — каждый своим цветом, с небольшим смещением по вертикали
  for (let k = 0; k < code.length; k++) {
    const glyph = FONT[code[k]];
    const x0 = marginX + k * (glyphW + spacing);
    const y0 = marginY + Math.floor(Math.random() * 5) - 2;
    const r = Math.floor(Math.random() * 120);
    const g = Math.floor(Math.random() * 120);
    const b = Math.floor(Math.random() * 120);

    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === '1') {
          for (let py = 0; py < scale; py++) {
            for (let px = 0; px < scale; px++) {
              // лёгкая «рваность» краёв, чтобы картинку нельзя было распознать по сетке
              if (Math.random() < 0.94) {
                setPixel(x0 + col * scale + px, y0 + row * scale + py, r, g, b);
              }
            }
          }
        }
      }
    }
  }

  return encodePng(width, height, pixels);
}

module.exports = { generateCode, generateCaptchaImage };
