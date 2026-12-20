const { DataTypes } = require('sequelize')

// Size uses the same range on SQLite and MariaDB.
module.exports = () => ({
  name: { type: DataTypes.STRING, allowNull: false },
  size: { type: DataTypes.INTEGER, allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  image: DataTypes.TEXT('long')
})
