const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loadService(client) {
  const source = ts.transpileModule(fs.readFileSync('supabase.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(source, {
    exports, require: () => ({ createClient: () => client }),
    console: { ...console, error() {} },
  });
  return exports.db;
}

async function main() {
  let savedBatches = [];
  let result = { data: null, error: { code: '42501', message: 'row-level security policy' } };
  const client = { from: table => table === 'tenants' ? ({ select: () => ({ order: () => ({ limit: () => ({ maybeSingle: async () => ({ data: { id: 'tenant' }, error: null }) }) }) }) }) : ({ upsert: batch => {
    savedBatches.push(batch);
    return { select: async () => result.error ? result : { data: batch.map(row => ({ id: row.id })), error: null } };
  } }) };
  const db = loadService(client);
  await assert.rejects(db.students.upsert([{ id: '1' }]), /RLS/);
  result = { error: null };
  savedBatches = [];
  await db.students.upsert(Array.from({ length: 578 }, (_, id) => ({ id: String(id) })));
  assert.deepEqual(savedBatches.map(batch => batch.length), [100, 100, 100, 100, 100, 78]);

  const emptyWrite = loadService({ from: table => table === 'tenants' ? ({ select: () => ({ order: () => ({ limit: () => ({ maybeSingle: async () => ({ data: { id: 'tenant' }, error: null }) }) }) }) }) : ({ upsert: () => ({ select: async () => ({ data: [], error: null }) }) }) });
  await assert.rejects(emptyWrite.students.upsert([{ id: '1' }]));

  const deniedUser = loadService({ from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'teacher' }, error: null }) }) }),
    update: () => ({ eq: () => ({ select: async () => ({ data: [], error: null }) }) }),
  }) });
  await assert.rejects(deniedUser.users.upsert([{ id: 'teacher' }]));

  const roster = Array.from({ length: 1001 }, (_, id) => ({ id: String(id) }));
  const paginated = loadService({ from: () => ({ select: () => ({ order: () => ({
    range: async (start, end) => ({ data: roster.slice(start, end + 1), error: null }),
  }) }) }) });
  assert.equal((await paginated.students.getAll()).length, 1001);
  assert.equal((await paginated.users.getAll()).length, 1001);
  console.log('PASS: rejected RLS, unconfirmed student/user writes, 578-row batching, complete student/teacher pagination.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
