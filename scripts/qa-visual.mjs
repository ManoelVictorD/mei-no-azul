// QA visual real (auditoria quíntupla 17/12/2026): axe-core +
// playwright-core + pngjs (devDependencies fixadas).
// Serve web/dist com fallback SPA e intercepta /v1/* com respostas
// determinísticas (tela real do painel sem backend), e reprova com:
//  - qualquer mensagem de console/pageerror (console-zero);
//  - violação axe critical/serious (desktop/tablet/mobile);
//  - overflow horizontal em qualquer viewport (1440/768/390);
//  - diff visual da screenshot desktop vs baseline PNG versionada
//    acima do teto (visual-regression, diff por pixel com pngjs);
//  - estados carregando (skeleton aria-busy), vazio e erro com
//    recuperação ausentes no DOM.
// Uso: node scripts/qa-visual.mjs [--update-baseline]
// --update-baseline é manual e exige revisão visual da nova baseline.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const ROOT = 'web/dist';
const BASELINE = 'tests/visual/baseline.png';
const SHOTS_DIR = process.env.QA_SHOTS_DIR || 'tests/visual/shots';
// Teto cross-env: diff local medido 0,000% (mesma máquina, fonte
// Fontsource embutida no bundle); rasterização do Chrome do runner
// difere da local sem mudança de interface (precedente medido nos
// repos irmãos: 2,663% no CI). Teto 4,5% = medido + margem registrada.
const MAX_DIFF_RATIO = 0.045;
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];

const requireFrom = createRequire(join(process.cwd(), 'package.json'));
const { chromium } = requireFrom('playwright-core');
const { PNG } = requireFrom('pngjs');
const axePath = requireFrom.resolve('axe-core/axe.min.js');

function findChrome() {
  if (process.env.CHROMIUM_EXECUTABLE && existsSync(process.env.CHROMIUM_EXECUTABLE)) return process.env.CHROMIUM_EXECUTABLE;
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const cache = join(homedir(), '.cache', 'ms-playwright');
  if (existsSync(cache)) {
    for (const entry of readdirSync(cache).sort().reverse()) {
      for (const rel of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/chrome', 'chrome-linux64/chrome']) {
        const candidate = join(cache, entry, rel);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  for (const name of ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser']) {
    for (const dir of (process.env.PATH || '').split(':')) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
  }
  throw new Error('Chromium não encontrado (CHROMIUM_EXECUTABLE, cache do Playwright ou PATH).');
}

if (!existsSync(join(process.cwd(), ROOT, 'index.html'))) {
  throw new Error('web/dist ausente — rode npm run build:web antes do QA visual.');
}

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  const rel = normalize(urlPath === '/' ? 'index.html' : urlPath.slice(1));
  if (rel.startsWith('..')) { res.writeHead(403).end(); return; }
  let file = join(process.cwd(), ROOT, rel);
  if (!existsSync(file)) file = join(process.cwd(), ROOT, 'index.html'); // fallback SPA
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/`;

// ---- Respostas determinísticas da API (interceptadas no navegador) ----
const profile = {
  user_id: 'qa-user', business_name: 'Bolos da Ana', cnpj: null,
  activity_type: 'comercio', das_value_cents: 8205,
  simples_ceiling_cents: 8100000, opened_on: '2024-03-01',
};
const me = {
  id: 'qa-user', name: 'Ana Souza', email: 'ana@exemplo.com', profile,
  das2026: { comercio: 8205 }, activityLabels: { comercio: 'Comércio' },
  simplesCeilingCents: 8100000,
};
const series = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, '0')}`,
  label: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][i] + '/2026',
  receitas: 420000 + i * 15000, despesas: 260000 + i * 8000,
  faturamentoAcumulado: (i + 1) * 450000, teto: 8100000,
}));
const health = {
  profile,
  health: {
    notaGeral: 82, statusGeral: 'verde',
    areas: [
      { area: 'das', titulo: 'DAS', status: 'verde', nota: 100, detalhe: 'Guias do ano em dia.', valor: '12 guias' },
      { area: 'dividas', titulo: 'Dívidas', status: 'verde', nota: 100, detalhe: 'Nenhuma dívida em aberto.', valor: 'R$ 0,00' },
      { area: 'teto', titulo: 'Teto do Simples', status: 'amarelo', nota: 60, detalhe: 'Faturamento perto do teto anual.', valor: '66% do teto' },
      { area: 'caixa', titulo: 'Caixa do mês', status: 'verde', nota: 90, detalhe: 'Receitas acima das despesas.', valor: 'R$ 1.600,00' },
    ],
    alertas: [{ kind: 'teto', severidade: 'atencao', titulo: 'Teto do Simples', mensagem: 'Acompanhe o faturamento acumulado.' }],
    resumo: {
      faturamentoAnoCents: 5400000, tetoCents: 8100000, percentualTeto: 66,
      margemTetoCents: 2700000, caixaMesCents: 160000, dividasAbertasCents: 0,
      dasAtrasados: 0, dasPendentes: 1,
    },
  },
  series, month: '2026-12',
};

const failures = [];
function check(cond, label) {
  console.log(`${cond ? 'ok' : 'FALHA'} - ${label}`);
  if (!cond) failures.push(label);
}

let browser;
try {
  browser = await chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox'] });

  async function newQaPage(viewport, state) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', bypassCSP: true });
    const page = await ctx.newPage();
    const consoleMessages = [];
    page.on('console', (msg) => consoleMessages.push(`${msg.type()}: ${msg.text()}`));
    page.on('pageerror', (err) => consoleMessages.push(`pageerror: ${err.message}`));
    // Data fixa: título do painel (mês/ano) determinístico p/ baseline.
    await page.clock.install({ time: new Date('2026-12-17T12:00:00-03:00') });
    await page.route('**/v1/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (path === '/v1/session') return json(200, { authenticated: true });
      if (path === '/v1/me') return json(200, me);
      if (path === '/v1/demo-available') return json(200, { available: false });
      if (path === '/v1/health') {
        if (state.health === 'slow') await new Promise((r) => setTimeout(r, 1500));
        if (state.health === 'error') return json(500, { error: { code: 'INTERNAL_ERROR', message: 'Erro interno.' } });
        return json(200, health);
      }
      if (path === '/v1/transactions') return json(200, { items: [], total: 0 });
      if (path === '/v1/das') return json(200, { items: [], year: 2026 });
      if (path === '/v1/debts') return json(200, { items: [] });
      if (path === '/v1/checklist') return json(200, { items: [], done: 0, total: 0 });
      return json(404, { error: { code: 'NOT_FOUND', message: 'Recurso não encontrado.' } });
    });
    return { page, consoleMessages };
  }

  mkdirSync(SHOTS_DIR, { recursive: true });
  let desktopShot = null;

  for (const vp of VIEWPORTS) {
    const { page, consoleMessages } = await newQaPage({ width: vp.width, height: vp.height }, { health: 'ok' });
    await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });
    await page.getByRole('heading', { name: /Painel de saúde/ }).waitFor({ timeout: 15000 });
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.waitForTimeout(400);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    check(overflow.scrollWidth <= overflow.clientWidth + 1,
      `${vp.name} ${vp.width}px sem overflow horizontal (${overflow.scrollWidth}<=${overflow.clientWidth})`);

    await page.addScriptTag({ path: axePath });
    const axe = await page.evaluate(async () => await window.axe.run(document, { resultTypes: ['violations'] }));
    const blocking = axe.violations.filter((v) => ['critical', 'serious'].includes(v.impact));
    console.log(`axe ${vp.name}: ${axe.violations.length} violações (${blocking.length} critical/serious)`);
    for (const v of axe.violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nós)`);
      for (const n of v.nodes) console.log(`    ${n.html.slice(0, 220)} :: ${(n.failureSummary || '').replace(/\n/g, ' ')}`);
    }
    check(blocking.length === 0, `axe ${vp.name} sem violação critical/serious`);

    const shot = await page.screenshot({ animations: 'disabled' });
    writeFileSync(join(SHOTS_DIR, `${vp.name}-${vp.width}.png`), shot);
    if (vp.name === 'desktop') desktopShot = shot;
    check(consoleMessages.length === 0,
      `console-zero ${vp.name} (mensagens: ${JSON.stringify(consoleMessages)})`);
    await page.close();
  }

  // Regressão visual: screenshot desktop vs baseline versionada.
  if (process.argv.includes('--update-baseline')) {
    mkdirSync(join(process.cwd(), 'tests/visual'), { recursive: true });
    writeFileSync(join(process.cwd(), BASELINE), desktopShot);
    console.log(`baseline atualizada: ${BASELINE} (${desktopShot.length} bytes) — revisão visual obrigatória`);
  } else {
    const expected = PNG.sync.read(readFileSync(join(process.cwd(), BASELINE)));
    const actual = PNG.sync.read(desktopShot);
    check(expected.width === actual.width && expected.height === actual.height,
      `visual-regression dimensões iguais à baseline (${actual.width}x${actual.height})`);
    let diff = 0;
    for (let i = 0; i < expected.data.length; i += 4) {
      if (Math.abs(expected.data[i] - actual.data[i]) > 16
        || Math.abs(expected.data[i + 1] - actual.data[i + 1]) > 16
        || Math.abs(expected.data[i + 2] - actual.data[i + 2]) > 16) diff++;
    }
    const ratio = diff / (expected.width * expected.height);
    console.log(`visual-regression: screenshot vs baseline diff ${(ratio * 100).toFixed(3)}% (máx ${MAX_DIFF_RATIO * 100}%)`);
    check(ratio <= MAX_DIFF_RATIO, 'visual-regression diff dentro do teto');
  }

  // Estado carregando: API lenta => skeleton aria-busy visível, depois painel.
  {
    const { page, consoleMessages } = await newQaPage({ width: 1280, height: 800 }, { health: 'slow' });
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const loading = page.locator('[aria-busy="true"]');
    await loading.first().waitFor({ state: 'visible', timeout: 10000 });
    const loadingText = await page.locator('body').innerText();
    check(/Carregando/.test(loadingText), 'estado carregando: skeleton/spinner aria-busy com texto visível');
    await page.getByRole('heading', { name: /Painel de saúde/ }).waitFor({ timeout: 15000 });
    check(consoleMessages.length === 0, `console-zero carregando (${JSON.stringify(consoleMessages)})`);
    await page.close();
  }

  // Estado vazio: lançamentos vazios => mensagem com próxima ação.
  {
    const { page, consoleMessages } = await newQaPage({ width: 1280, height: 800 }, { health: 'ok' });
    await page.goto(`${base}#/lancamentos`, { waitUntil: 'networkidle', timeout: 30000 });
    await page.getByText(/Nenhum lançamento neste filtro/).waitFor({ timeout: 15000 });
    check(true, 'estado vazio: "Nenhum lançamento" com próxima ação visível');
    check(consoleMessages.length === 0, `console-zero vazio (${JSON.stringify(consoleMessages)})`);
    await page.close();
  }

  // Estado erro: API 500 => alerta com recuperação; retry restaura o painel.
  // O Chrome registra no console o recurso 500 induzido de propósito;
  // qualquer OUTRA mensagem reprova (console-zero nos demais cenários).
  {
    const state = { health: 'error' };
    const { page, consoleMessages } = await newQaPage({ width: 1280, height: 800 }, state);
    await page.goto(base, { waitUntil: 'networkidle', timeout: 30000 });
    await page.getByRole('alert').waitFor({ timeout: 15000 });
    const alertText = await page.getByRole('alert').innerText();
    check(/Não foi possível carregar o painel/.test(alertText), 'estado erro: alerta visível com API 500');
    state.health = 'ok';
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await page.getByRole('heading', { name: /Painel de saúde/ }).waitFor({ timeout: 15000 });
    check(true, 'estado erro: recuperação via "Tentar de novo" restaura o painel');
    const unexpected = consoleMessages.filter((m) => !/Failed to load resource.*500/.test(m));
    check(unexpected.length === 0,
      `console-zero erro além do 500 induzido (inesperadas: ${JSON.stringify(unexpected)}; induzidas: ${consoleMessages.length - unexpected.length})`);
    await page.close();
  }
} finally {
  if (browser) await browser.close();
  server.close();
}

if (failures.length) {
  console.error(`qa-visual: ${failures.length} falha(s): ${failures.join('; ')}`);
  process.exit(1);
}
console.log('qa-visual: OK (axe, 3 viewports, console-zero, visual-regression, estados)');
