const express = require('express')
const openDatabase = require('./models')

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

function validId(id) {
  return Number.isSafeInteger(id) && id > 0
}

function validate(body, fields, partial) {
  if (!body || Array.isArray(body) || typeof body !== 'object' ||
      !Object.keys(body).length || Object.keys(body).some(key => !fields.includes(key))) {
    fail(400, 'Expected a JSON object with fields from ' + fields.join(', '))
  }
  for (const key of fields) {
    const value = body[key]
    if (partial && value === undefined) continue
    if (key === 'starIds') {
      if (!Array.isArray(value) || !value.every(validId) || new Set(value).size !== value.length)
        fail(400, 'starIds must be an array of distinct positive integers')
    } else if (key === 'size' || key === 'galaxyId') {
      if (!validId(value)) fail(400, key + ' must be a positive integer')
    } else {
      if (typeof value !== 'string' || !value.trim()) fail(400, key + ' is required')
      body[key] = value.trim()
      if (key === 'name' && body[key].length > 255) fail(400, 'Name too long')
    }
  }
}

async function createApp(storage = process.env.DB_FILE || 'space.sqlite') {
  const { db, Galaxy, Star, Planet } = openDatabase(storage)
  await db.sync()
  const app = express()
  app.use(express.json())

  function resource(path, Model, include, extra = []) {
    const fields = ['name', 'size', 'description', ...extra]
    const item = path + '/:id'

    async function find(id, options = {}) {
      if (!/^[1-9]\d*$/.test(id) || !validId(Number(id))) fail(400, 'Invalid ID')
      const row = await Model.findByPk(id, options)
      if (!row) fail(404, Model.name + ' not found')
      return row
    }

    app.get(path, async (req, res) => {
      res.json(await Model.findAll({ include, order: [['id', 'ASC']] }))
    })
    app.get(item, async (req, res) => res.json(await find(req.params.id, { include })))

    async function save(req, res) {
      validate(req.body, fields, req.method === 'PATCH')
      const { starIds, ...values } = req.body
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
      if (req.method === 'POST') res.status(201).location(path + '/' + result.id)
      res.json(result)
    }

    app.post(path, save)
    app.put(item, save)
    app.patch(item, save)
    app.delete(item, async (req, res) => {
      const row = await find(req.params.id)
      await row.destroy()
      res.status(204).end()
    })
  }

  const links = association => ({ association, through: { attributes: [] } })
  resource('/galaxies', Galaxy, ['stars'])
  resource('/stars', Star, ['galaxy', links('planets')], ['galaxyId'])
  resource('/planets', Planet, [links('stars')], ['starIds'])

  app.use((req, res) => res.status(404).json({ error: 'Route not found' }))
  app.use((err, req, res, next) => {
    if (err.name === 'SequelizeForeignKeyConstraintError')
      return res.status(409).json({ error: 'Remove or move related stars first' })
    if (err.status >= 400 && err.status < 500)
      return res.status(err.status).json({ error: err.type ? 'Invalid request body' : err.message })
    console.error(err)
    res.status(500).json({ error: 'Internal server error' })
  })
  return { app, db }
}

if (require.main === module) {
  createApp().then(({ app }) => {
    const port = Number(process.env.PORT || 3000)
    app.listen(port, () => console.log('Star Tracker listening on port ' + port))
  }).catch(error => {
    console.error(error)
    process.exitCode = 1
  })
}
module.exports = createApp
