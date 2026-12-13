const test = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const createApp = require('./server')

async function start(t, file = ':memory:') {
  const { app, db } = await createApp(file)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  async function close() {
    if (!server.listening) return
    await new Promise(resolve => server.close(resolve))
    await db.close()
  }
  t.after(close)
  async function request(method, route, status, body) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + route, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    })
    const data = await response.text()
    assert.equal(response.status, status, method + ' ' + route + ' ' + data)
    return data ? JSON.parse(data) : null
  }
  return { request, close }
}

const galaxy = { name: 'Milky Way', size: 100000, description: 'Spiral galaxy' }
const star = { name: 'A', size: 10, description: 'Primary', galaxyId: 1 }
const planet = { name: 'P', size: 2, description: 'Test planet', starIds: [1, 2] }

for (const [route, body] of [['/galaxies', galaxy], ['/stars', star], ['/planets', { ...planet, starIds: [] }]]) {
  test(route + ' create, list, read, replace, patch and delete', async t => {
    const { request } = await start(t)
    if (route === '/stars') await request('POST', '/galaxies', 201, galaxy)
    const row = await request('POST', route, 201, body)
    const url = route + '/' + row.id
    assert.deepEqual(await request('GET', route, 200), [row])
    assert.deepEqual(await request('GET', url, 200), row)
    await request('PUT', url, 200, { ...body, size: 4 })
    await request('PATCH', url, 200, { name: 'Updated' })
    const updated = await request('GET', url, 200)
    assert.equal(updated.size, 4)
    assert.equal(updated.name, 'Updated')
    await request('DELETE', url, 204)
    await request('GET', url, 404)
    assert.deepEqual(await request('GET', route, 200), [])
  })
}

test('binary orbit persists after reopening the database', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'orbit-'))
  const file = path.join(dir, 'test.sqlite')
  const first = await start(t, file)
  await first.request('POST', '/galaxies', 201, galaxy)
  await first.request('POST', '/stars', 201, star)
  await first.request('POST', '/stars', 201, { ...star, name: 'B' })
  await first.request('POST', '/planets', 201, planet)
  await first.close()
  const { request, close } = await start(t, file)
  assert.equal((await request('GET', '/galaxies/1', 200)).stars.length, 2)
  assert.equal((await request('GET', '/stars/2', 200)).planets[0].name, 'P')
  await request('DELETE', '/galaxies/1', 409)
  await request('PATCH', '/planets/1', 400, { size: 7, starIds: [99] })
  const saved = await request('GET', '/planets/1', 200)
  assert.equal(saved.size, 2)
  assert.equal(saved.stars.length, 2)
  await request('DELETE', '/stars/1', 204)
  assert.deepEqual((await request('GET', '/planets/1', 200)).stars.map(s => s.id), [2])
  await request('PATCH', '/planets/1', 200, { starIds: [] })
  assert.deepEqual((await request('GET', '/stars/2', 200)).planets, [])
  await close()
  await fs.rm(dir, { recursive: true })
})

test('rejects invalid input and missing references', async t => {
  const { request } = await start(t)
  for (const invalid of [{ size: 0 }, { size: 1.2 }, { name: ' ' }, { id: 8 }])
    await request('POST', '/galaxies', 400, { ...galaxy, ...invalid })
  await request('POST', '/stars', 400, star)
  await request('POST', '/planets', 400, { ...planet, starIds: [1, 1] })
  await request('GET', '/stars/x', 400)
  await request('DELETE', '/planets/7', 404)
})
