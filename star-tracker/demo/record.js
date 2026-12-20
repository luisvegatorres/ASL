const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const createApp = require('../server')
const { once } = require('node:events')

async function record() {
  // Always use an isolated database, even if a real library is configured.
  const { app, db } = await createApp(':memory:')
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const browser = await chromium.launch()
  const size = { width: 1366, height: 900 }
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:' + server.address().port,
    viewport: size, recordVideo: { dir: 'recordings', size }
  })
  const page = await context.newPage()
  const pause = () => page.waitForTimeout(1450)
  const click = async name => {
    const area = ['Galaxies', 'Stars', 'Planets', 'Library'].includes(name) ? 'nav' : 'main'
    await page.locator(area).getByText(name, { exact: true }).click({ timeout: 5000 })
    await pause()
  }
  page.on('dialog', dialog => dialog.accept())
  const objects = [
    ['Galaxies', 'galaxy', 'Milky Way', 'Barred spiral galaxy in the Local Group.', '100000'],
    ['Stars', 'star', 'Sun', 'Yellow dwarf at the center of our solar system.', '109'],
    ['Planets', 'planet', 'Saturn', 'Gas giant with a prominent ring system.', '9']
  ]
  try {
    await page.goto('/')
    await pause()
    for (const [i, [collection, type, name, description, value]] of objects.entries()) {
      await click(collection)
      await click('+ Add ' + type)
      await page.locator('[name=name]').pressSequentially(name, { delay: 95 })
      await page.locator('[name=size]').fill(i === 0 ? '0' : value)
      await page.locator('textarea').pressSequentially(description, { delay: 35 })
      if (i === 0) {
        await click('Create galaxy')
        assert.equal(await page.locator(':invalid[name=size]').count(), 1)
        await page.locator('[name=size]').fill(value)
      }
      if (i === 1) await page.locator('select').selectOption({ label: 'Milky Way' })
      if (i === 2) await page.getByLabel('Sun').check()
      await page.locator('[type=file]').setInputFiles(path.join(__dirname, '../public/' + i + '.jpg'))
      await pause()
      await click('Create ' + type)
      assert.equal(await page.locator('h1').innerText(), name)
      await click('Edit ' + type)
      await page.locator('textarea').fill(description + ' Catalog entry verified.')
      await pause()
      await click('Save changes')
      assert.match(await page.locator('article p').innerText(), /verified/)
      assert.equal(await page.locator('article img').count(), 1)
      if (i > 0) assert.equal(await page.locator('.link').innerText(), objects[i-1][2])
      await click('Library')
    }
    for (const [collection, , name] of objects.reverse()) {
      await click(collection)
      await click(name)
      await click('Delete')
      assert.equal(await page.locator('.empty').count(), 1)
    }
    await click('Library')
  } finally {
    await context.close()
    await browser.close()
    server.close()
    await db.close()
  }
}
record().catch(error => { console.error(error); process.exit(1) })
