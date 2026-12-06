const assert = require('node:assert/strict')
const url = 'http://localhost:8080/contacts'
async function verify() {
  const page = await fetch(url + '?page=2&size=5')
  assert.equal(page.headers.get('x-page-next'), '3')
  assert.equal(page.headers.get('x-page-prev'), '1')
  assert.equal((await page.json()).length, 5)
  assert.equal((await fetch(url + '?page=999')).status, 416)
  assert.equal((await fetch(url + '?size=21')).status, 400)
  console.log('PASS  Pagination headers, page bounds and size limit')
  const create = await fetch(url, { method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fname: 'Eva', lname: 'Cruz', email: 'eva@example.org',
      birthday: '1993-04-20', phone: '407-555-0199' }) })
  assert.equal(create.status, 303)
  const item = new URL(create.headers.get('location'), url)
  assert.equal((await fetch(item)).status, 200)
  const removed = await fetch(item, { method: 'DELETE', redirect: 'manual' })
  assert.equal(removed.status, 303)
  assert.equal(removed.headers.get('location'), '/contacts')
  assert.equal((await fetch(item)).status, 404)
  console.log('PASS  Created contact returned 200, DELETE returned 303, subsequent GET returned 404')
}
verify().catch(error => { console.error(error); process.exitCode = 1 })
