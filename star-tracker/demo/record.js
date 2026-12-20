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
  const { spawn, execFileSync } = require('node:child_process')
  const fs = require('node:fs')
  const browser = await chromium.launch({
    headless: false,
    ignoreDefaultArgs: ['--enable-automation'],
    args: ['--window-position=0,0', '--window-size=1440,900', '--disable-infobars']
  })
  const page = await browser.newPage({ viewport: null })
  page.setDefaultTimeout(8000)
  const pause = ms => page.waitForTimeout(ms)
  await page.goto('http://127.0.0.1:' + server.address().port + '/')
  await pause(1200)
  const frame = await page.evaluate(() => ({
    x: screenX + Math.round((outerWidth - innerWidth) / 2),
    y: screenY + outerHeight - innerHeight,
    width: innerWidth, height: innerHeight
  }))
  console.log('Browser content area', frame)
  assert.ok(frame.width >= 1350 && frame.height >= 700 && frame.y > 30)
  let x = 1190, y = 735
  execFileSync('xdotool', ['mousemove', String(x), String(y)])
  fs.mkdirSync('recordings', { recursive: true })
  const capture = spawn('ffmpeg', [
    '-loglevel', 'warning', '-y', '-f', 'x11grab', '-draw_mouse', '1',
    '-framerate', '30', '-video_size', '1440x900', '-i', process.env.DISPLAY,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p',
    '-r', '30', '-movflags', '+faststart', 'recordings/Star-Tracker-Demo.mp4'
  ], { stdio: ['pipe', 'ignore', 'inherit'] })
  const finished = once(capture, 'close')

  // Move the desktop pointer along an eased curve, including between pages.
  async function point(target, offset) {
    await target.waitFor()
    let box = await target.boundingBox()
    if (box.y < 20 || box.y + box.height > frame.height - 65) {
      await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      await pause(900)
      box = await target.boundingBox()
    }
    const tx = frame.x + box.x + (offset ?? box.width / 2)
    const ty = frame.y + box.y + box.height / 2
    const steps = Math.round(25 + Math.min(42, Math.hypot(tx - x, ty - y) / 20))
    const args = []
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const ease = t * t * (3 - 2 * t)
      args.push('mousemove', String(Math.round(x + (tx - x) * ease)),
        String(Math.round(y + (ty - y) * ease - 14 * Math.sin(Math.PI * ease))),
        'sleep', '0.016')
    }
    execFileSync('xdotool', args)
    x = tx
    y = ty
    await pause(220)
  }

  async function click(name) {
    const area = ['Galaxies', 'Stars', 'Planets', 'Library'].includes(name) ? 'nav' : 'main'
    const target = page.locator(area).getByText(name, { exact: true })
    await point(target)
    await target.click({ delay: 110 })
    await pause(1300)
  }

  async function typeInto(selector, text, append = false) {
    const field = page.locator(selector)
    await point(field, 45)
    await field.click({ position: { x: 45, y: 18 } })
    await field.press(append ? 'Control+End' : 'Control+a')
    await pause(300)
    for (const [index, letter] of [...text].entries()) {
      await page.keyboard.type(letter, { delay: 145 + (index * 17) % 70 })
    }
    await pause(450)
  }

  page.on('dialog', async dialog => {
    await pause(1400)
    await dialog.accept()
  })
  const objects = [
    ['Galaxies', 'galaxy', 'Milky Way', 'A barred spiral galaxy.', '100000', ' Home to our solar system.'],
    ['Stars', 'star', 'Sun', 'A yellow dwarf star.', '109', ' Its light reaches Earth in eight minutes.'],
    ['Planets', 'planet', 'Saturn', 'A gas giant with rings.', '9', ' Sixth planet from the Sun.']
  ]
  try {
    await pause(2300)
    for (const [i, [collection, type, name, description, value, edit]] of objects.entries()) {
      console.log('Creating and editing', name)
      await click(collection)
      await click('+ Add ' + type)
      await typeInto('[name=name]', name)
      await typeInto('[name=size]', i === 0 ? '0' : value)
      await typeInto('textarea', description)
      if (i === 0) {
        await click('Create galaxy')
        assert.equal(await page.locator(':invalid[name=size]').count(), 1)
        await typeInto('[name=size]', value)
      }
      if (i === 1) {
        const select = page.locator('select')
        await point(select)
        await select.focus()
        await page.keyboard.press('ArrowDown')
        assert.equal(await select.inputValue(), '1')
        await pause(700)
      }
      if (i === 2) {
        await point(page.getByLabel('Sun'))
        await page.getByLabel('Sun').check()
        await pause(700)
      }
      const input = page.locator('[type=file]')
      await point(input, 55)
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'), input.click({ position: { x: 55, y: 20 } })
      ])
      await pause(500)
      await chooser.setFiles({
        name: name + '.jpg', mimeType: 'image/jpeg',
        buffer: fs.readFileSync(path.join(__dirname, '../public/' + i + '.jpg'))
      })
      await pause(1100)
      await click('Create ' + type)
      assert.equal(await page.locator('h1').innerText(), name)
      await click('Edit ' + type)
      await typeInto('textarea', edit, true)
      await click('Save changes')
      assert.equal(await page.locator('article p').innerText(), description + edit)
      assert.ok(await page.locator('article img').evaluate(img => img.naturalWidth > 0))
      if (i > 0) assert.equal(await page.locator('.link').innerText(), objects[i-1][2])
      await click('Library')
    }
    for (const [collection, , name] of objects.reverse()) {
      console.log('Reading and deleting', name)
      await click(collection)
      await click(name)
      await click('Delete')
      await page.locator('.empty').waitFor()
    }
    await click('Library')
    await pause(1000)
  } finally {
    capture.stdin.end('q')
    const [code] = await finished
    await browser.close()
    server.close()
    await db.close()
    assert.equal(code, 0)
  }
}
record().catch(error => { console.error(error); process.exit(1) })
