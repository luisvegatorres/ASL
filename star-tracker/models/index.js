const { Sequelize, DataTypes } = require('sequelize')

function openDatabase(storage) {
  const options = { logging: false, define: { timestamps: false } }
  const db = process.env.DATABASE_URL && !storage
    ? new Sequelize(process.env.DATABASE_URL, options)
    : new Sequelize({ ...options, dialect: 'sqlite', storage: storage || process.env.DB_FILE || 'space.sqlite' })

  const Galaxy = require('./galaxy')(db)
  const Star = require('./star')(db)
  const Planet = require('./planet')(db)
  const StarsPlanets = db.define('StarsPlanets', {
    starId: { type: DataTypes.INTEGER, primaryKey: true },
    planetId: { type: DataTypes.INTEGER, primaryKey: true }
  }, { tableName: 'StarsPlanets' })

  Galaxy.hasMany(Star, { as: 'stars', foreignKey: 'galaxyId', onDelete: 'RESTRICT' })
  Star.belongsTo(Galaxy, { as: 'galaxy', foreignKey: { name: 'galaxyId', allowNull: false },
    onDelete: 'RESTRICT' })
  Star.belongsToMany(Planet, { as: 'planets', through: StarsPlanets,
    foreignKey: 'starId', otherKey: 'planetId' })
  Planet.belongsToMany(Star, { as: 'stars', through: StarsPlanets,
    foreignKey: 'planetId', otherKey: 'starId' })
  return { db, Galaxy, Star, Planet }
}

module.exports = openDatabase
