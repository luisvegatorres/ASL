const multer = require('multer')
const { imageSize } = require('image-size')
const { fail, validate, validId } = require('./validate')

const upload = multer({ limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 100 } }).single('image')

function picture(file) {
  let type
  try { type = imageSize(file.buffer).type } catch { fail(400, 'Unreadable image') }
  if (!['png', 'jpg', 'webp'].includes(type)) fail(400, 'Choose a PNG, JPEG or WebP image')
  return 'data:image/' + (type === 'jpg' ? 'jpeg' : type) + ';base64,' + file.buffer.toString('base64')
}

// HTML sends strings and omits unchecked boxes. JSON keeps its native types.
function normalize(body, extra) {
  for (const key of ['size', 'galaxyId']) {
    if (typeof body[key] === 'string') body[key] = Number(body[key])
  }
  if (extra.includes('starIds')) body.starIds = [].concat(body.starIds ?? []).map(Number)
}

module.exports = function registerRoutes(app, { db, Galaxy, Star, Planet }) {
  app.get('/', async (req, res) => {
    const counts = await Promise.all([Galaxy.count(), Star.count(), Planet.count()])
    res.render('home', { counts })
  })

  function resource(path, Model, include, extra = []) {
    const fields = ['name', 'size', 'description', ...extra]
    const item = path + '/:id'
    const title = Model.name
    app.use(path, (req, res, next) => {
      Object.assign(res.locals, { path, title, plural: path.slice(1) })
      next()
    })

    async function find(id, options = {}) {
      if (!/^[1-9]\d*$/.test(id) || !validId(Number(id))) fail(400, 'Invalid ID')
      const row = await Model.findByPk(id, options)
      if (!row) fail(404, Model.name + ' not found')
      return row
    }

    async function form(res, row) {
      const parent = Model === Star ? Galaxy : Model === Planet ? Star : null
      const choices = parent ? await parent.findAll({ order: [['name', 'ASC']], attributes: ['id','name'] }) : []
      res.render('form', { row, choices })
    }

    app.get(path, async (req, res) => {
      const rows = await Model.findAll({ include, order: [['id', 'ASC']] })
      if (res.locals.html) return res.render('list', { rows })
      res.json(rows)
    })
    app.get(path + '/new', (req, res) => form(res, {}))
    app.get(item + '/edit', async (req, res) => form(res, await find(req.params.id, { include })))
    app.get(item, async (req, res) => {
      const row = await find(req.params.id, { include })
      if (res.locals.html) return res.render('detail', { row })
      res.json(row)
    })

    async function save(req, res) {
      if (req.is('multipart/form-data', 'application/x-www-form-urlencoded'))
        normalize(req.body, extra)
      validate(req.body, fields, req.method === 'PATCH')
      const { starIds, ...values } = req.body
      if (req.file) values.image = picture(req.file)
      const result = await db.transaction(async transaction => {
        const options = { transaction }
        if (values.galaxyId && !await Galaxy.findByPk(values.galaxyId, options))
          fail(400, 'Unknown galaxyId')
        if (starIds && await Star.count({ transaction, where: { id: starIds } }) !== starIds.length)
          fail(400, 'Unknown star ID')

        // Commit the object and its orbit links together.
        const row = req.params.id
          ? await (await find(req.params.id, options)).update(values, options)
          : await Model.create(values, options)
        if (starIds) await row.setStars(starIds, options)
        return row.reload({ transaction, include })
      })
      const url = path + '/' + result.id
      if (res.locals.html) return res.redirect(303, url)
      if (!req.params.id) res.status(201).location(url)
      res.json(result)
    }

    async function remove(req, res) {
      const row = await find(req.params.id)
      await row.destroy()
      if (res.locals.html) return res.redirect(303, path)
      res.status(204).end()
    }

    app.post(path, upload, save)
    app.put(item, upload, save)
    app.patch(item, upload, save)
    app.delete(item, remove)
    // Native HTML forms only support GET and POST.
    app.post(item + '/edit', upload, save)
    app.post(item + '/delete', remove)
  }

  const links = association => ({ association, through: { attributes: [] } })
  resource('/galaxies', Galaxy, ['stars'])
  resource('/stars', Star, ['galaxy', links('planets')], ['galaxyId'])
  resource('/planets', Planet, [links('stars')], ['starIds'])

}
