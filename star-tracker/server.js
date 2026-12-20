const express = require('express')
const multer = require('multer')
const path = require('node:path')
const openDatabase = require('./models')
const registerRoutes = require('./routes')
const { fail } = require('./routes/validate')

async function createApp(storage) {
  const models = openDatabase(storage)
  const { db, Galaxy, Star, Planet } = models
  await db.sync()
  // Upgrade existing Week 3 databases without rebuilding populated tables.
  const schema = db.getQueryInterface()
  for (const model of [Galaxy, Star, Planet]) {
    const table = model.getTableName()
    if (!(await schema.describeTable(table)).image)
      await schema.addColumn(table, 'image', { type: model.rawAttributes.image.type })
  }

  const app = express()
  app.set('view engine', 'ejs')
  app.set('views', path.join(__dirname, 'views'))
  app.use(express.static(path.join(__dirname, 'public')))
  app.use((req, res, next) => {
    res.vary('Accept').vary('Content-Type')
    res.locals.html = req.is('application/json') ? false :
      Boolean(req.is('multipart/form-data', 'application/x-www-form-urlencoded') ||
        /^text\/html/i.test(req.get('Content-Type') || '') ||
        (!/^application\/json/i.test(req.get('Content-Type') || '') &&
          req.accepts('json', 'html') === 'html'))
    next()
  })
  app.use(express.json())
  app.use(express.urlencoded({ extended: false }))
  registerRoutes(app, models)
  app.use(() => fail(404, 'Route not found'))
  app.use((err, req, res, next) => {
    let status = err.status || 500
    let message = err.type ? 'Invalid request body' : err.message
    if (err.name === 'SequelizeForeignKeyConstraintError') {
      status = 409
      message = 'Move or delete the stars in this galaxy first.'
    } else if (err instanceof multer.MulterError) {
      status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      message = 'Upload one image up to 2 MB.'
    } else if (status >= 500) {
      console.error(err)
      message = 'Internal server error'
    }
    res.status(status)
    if (res.locals.html) return res.render('error', { message, status })
    res.json({ error: message })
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
