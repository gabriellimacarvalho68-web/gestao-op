const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function criarDB() {
  const storage = new Map();
  const contexto = vm.createContext({
    Date, Intl, crypto: globalThis.crypto,
    localStorage: {
      getItem: chave => storage.get(chave) || null,
      setItem: (chave, valor) => storage.set(chave, String(valor)),
    },
  });
  const fonte = fs.readFileSync(path.join(__dirname, '..', 'db.js'), 'utf8');
  vm.runInContext(`${fonte}\nthis.DB = DB;`, contexto);
  return contexto.DB;
}

test('LIVE Studio e filtros de disponíveis/anunciadas funcionam juntos', () => {
  const db = criarDB();
  assert.ok(Array.from(db.STATUS).includes('LIVE Studio'));

  const shop = db.criarConta({ username: 'shop', fornecedor: 'KAUAN', preco_compra: 50, status: 'Shop' });
  const live = db.criarConta({ username: 'live', fornecedor: 'kauan', preco_compra: 80, status: 'LIVE Studio', anunciada: true });
  const vendida = db.criarConta({ username: 'vendida', fornecedor: ' Kauan ', preco_compra: 100, status: 'Nada' });
  db.registrarVenda(vendida.id, { preco_venda: 200 });

  assert.deepEqual(
    Array.from(db.listarContas({ status: 'Disponíveis' }), c => c.id).sort(),
    [shop.id, live.id].sort()
  );
  assert.deepEqual(Array.from(db.listarContas({ status: 'Anunciadas' }), c => c.id), [live.id]);
  assert.deepEqual(Array.from(db.listarContas({ status: 'LIVE Studio' }), c => c.id), [live.id]);
});

test('consolida fornecedores repetidos e calcula quantidade, investimento e lucro', () => {
  const db = criarDB();
  db.criarConta({ username: 'uma', fornecedor: 'KAUAN', preco_compra: 50 });
  const duas = db.criarConta({ username: 'duas', fornecedor: '  kauan  ', preco_compra: 100 });
  db.registrarVenda(duas.id, { preco_venda: 180 });

  const fornecedores = db.listarFornecedores();
  assert.equal(fornecedores.length, 1);
  assert.equal(fornecedores[0].contas, 2);
  assert.equal(fornecedores[0].vendidas, 1);
  assert.equal(fornecedores[0].investido, 150);
  assert.equal(fornecedores[0].lucro, 80);
  assert.throws(() => db.criarFornecedor('Káuan'), /já está cadastrado/i);

  db.renomearFornecedor(fornecedores[0].id, 'Kauan Silva');
  assert.ok(Array.from(db.listarContas(), c => c.fornecedor).every(nome => nome === 'Kauan Silva'));

  const backupAntigo = JSON.parse(db.exportar());
  delete backupAntigo.fornecedores;
  db.importar(JSON.stringify(backupAntigo));
  assert.equal(db.listarFornecedores().length, 1);
  assert.equal(db.listarFornecedores()[0].contas, 2);
});
