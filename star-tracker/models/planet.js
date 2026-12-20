const fields = require('./fields')
module.exports = db => db.define('Planet', fields())
