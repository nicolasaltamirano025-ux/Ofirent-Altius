// Pruebas del formulario de contacto (api/lead.js) y su filtro de bots.
//   node --test tests/
// Sin red real: fetch falso que imita Airtable.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const handler = require(path.join(RAIZ, 'ofirent-resenas-site', 'api', 'lead.js'));
const { motivoSpam } = require(path.join(RAIZ, 'ofirent-resenas-site', 'api', '_lib', 'spam.js'));

const PERSONA = {
  name: 'Mariana Mendoza', phone: '5512345678', email: 'mariana@example.test',
  company: 'Despacho', location: 'Roma', serviceType: 'Oficina equipada',
  comments: 'Busco oficina para 6', source: 'OfiRent CDMX', sitio_web: '', ms: 45000,
};

async function enviar(body, method = 'POST') {
  const antes = { fetch: global.fetch, warn: console.warn, t: process.env.AIRTABLE_TOKEN, b: process.env.AIRTABLE_BASE_ID };
  const guardados = []; const avisos = [];
  process.env.AIRTABLE_TOKEN = 'tok_test'; process.env.AIRTABLE_BASE_ID = 'appTEST';
  global.fetch = async (url, op) => { guardados.push(JSON.parse(op.body).fields); return { ok: true, text: async () => '' }; };
  console.warn = (m) => avisos.push(m);
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(j) { this.body = j; }, end() {} };
  try { await handler({ method, headers: { origin: 'https://www.ofirent.com.mx' }, body }, res); }
  finally {
    global.fetch = antes.fetch; console.warn = antes.warn;
    for (const [k, v] of [['AIRTABLE_TOKEN', antes.t], ['AIRTABLE_BASE_ID', antes.b]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
  return { res, guardados, avisos };
}

test('una persona se guarda igual que antes, sin campos nuevos en Airtable', async () => {
  const { res, guardados } = await enviar(PERSONA);
  assert.equal(res.code, 200);
  assert.deepEqual(guardados, [{
    Nombre: 'Mariana Mendoza', 'Teléfono': '5512345678', Correo: 'mariana@example.test', Empresa: 'Despacho',
    'Ubicacion Ofirent': 'Roma', 'Servicio de interés': 'Oficina equipada', Sitio: 'OfiRent CDMX', Comentarios: 'Busco oficina para 6',
  }]);
});

test('una página vieja en caché (sin sitio_web ni ms) sigue funcionando', async () => {
  const { sitio_web, ms, ...vieja } = PERSONA;
  const { res, guardados } = await enviar(vieja);
  assert.equal(res.code, 200); assert.equal(guardados.length, 1);
});

test('los bots no llegan a Airtable y reciben error, no un gracias', async () => {
  for (const cambio of [{ name: 'qXvRtLmPzKwBnYcD' }, { comments: 'hTrWqZxCvBnMkLp' }, { sitio_web: 'http://x.test' }, { ms: 300 }]) {
    const { res, guardados, avisos } = await enviar({ ...PERSONA, ...cambio });
    assert.equal(res.code, 422, JSON.stringify(cambio));
    assert.equal(guardados.length, 0);
    assert.equal(avisos.length, 1);
    assert.ok(!avisos[0].includes(PERSONA.email) && !avisos[0].includes(PERSONA.phone), 'el log no lleva datos personales');
  }
});

test('nombres reales poco comunes pasan', () => {
  for (const name of ['ANA LAURA', 'victori', 'McAllister', 'José Ángel', 'MariaFernandaLopez', 'JuanPabloDeLaCruz', 'GUADALUPE', 'Wolfeschlegelstein', 'O’Connor', 'XÓCHITL', 'DeLaRosaMtz']) {
    assert.equal(motivoSpam({ ...PERSONA, name }), '', name);
  }
  for (const comments of ['', 'Informes', 'URGENTE', 'Necesito RFC y domicilio fiscal', 'WhatsApp']) assert.equal(motivoSpam({ ...PERSONA, comments }), '', comments);
});

test('faltar datos sigue dando 400 y un cuerpo vacío no truena', async () => {
  assert.equal((await enviar({ ...PERSONA, phone: '' })).res.code, 400);
  assert.equal((await enviar(undefined)).res.code, 400);
});

test('los dos sitios mandan la trampa y el tiempo, y la trampa no se ve ni se enfoca', () => {
  for (const sitio of ['ofirent-cdmx-site', 'torre-altius-site']) {
    const html = fs.readFileSync(path.join(RAIZ, sitio, 'index.html'), 'utf8');
    assert.match(html, /<div aria-hidden="true"[^>]*>.*name="sitio_web" tabindex="-1" autocomplete="off"/);
    assert.match(html, /sitio_web: form\.sitio_web\.value,\s+ms: Date\.now\(\) - abierto/);
  }
});
