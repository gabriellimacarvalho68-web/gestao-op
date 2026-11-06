const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('filtra vendas por dias locais e ignora vendas canceladas', () => {
  const RealDate = Date;
  class DataFixa extends RealDate {
    constructor(...args) { super(...(args.length ? args : [2026, 10, 5, 12])); }
    static now() { return new RealDate(2026, 10, 5, 12).getTime(); }
  }
  const storage = new Map();
  const contexto = vm.createContext({
    Date: DataFixa, Intl, crypto: globalThis.crypto,
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'db.js'), 'utf8') + '\nthis.DB = DB;', contexto);
  const db = contexto.DB;
  function venda(nome, ano, mes, dia, hora = 12) {
    const conta = db.criarConta({ username: nome, fornecedor: 'Teste', preco_compra: 10 });
    db.registrarVenda(conta.id, { preco_venda: 20, data_venda: new RealDate(ano, mes - 1, dia, hora).toISOString() });
    return conta;
  }
  venda('hoje', 2026, 11, 5);
  venda('ontem', 2026, 11, 4);
  venda('segunda', 2026, 11, 2);
  venda('domingo', 2026, 11, 1);
  venda('mes-passado', 2026, 10, 31);
  venda('amanha', 2026, 11, 6);
  const cancelada = venda('cancelada', 2026, 11, 5);
  db.cancelarVenda(cancelada.id);
  const nomes = periodoVenda => Array.from(db.listarContas({ status: 'Vendida', periodoVenda }), c => c.username).sort();
  assert.deepEqual(nomes('hoje'), ['hoje']);
  assert.deepEqual(nomes('ontem'), ['ontem']);
  assert.deepEqual(nomes('semana'), ['hoje', 'ontem', 'segunda']);
  assert.deepEqual(nomes('mes'), ['domingo', 'hoje', 'ontem', 'segunda']);
  assert.equal(nomes('todas').length, 6);
  assert.equal(db.listarContas({ status: 'Comprada', periodoVenda: 'hoje' }).length, 1);
});
