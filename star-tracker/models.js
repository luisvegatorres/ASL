const { Sequelize, DataTypes } = require('sequelize')

function openDatabase(storage) {
  const db = new Sequelize({ dialect: 'sqlite', storage, logging: false,
    define: { timestamps: false } })

  function object(name) {
    return db.define(name, {
      name: { type: DataTypes.STRING, allowNull: false },
      size: { type: DataTypes.INTEGER, allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false }
    })
  }

  const Galaxy = object('Galaxy')
  const Star = object('Star')
  const Planet = object('Planet')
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
