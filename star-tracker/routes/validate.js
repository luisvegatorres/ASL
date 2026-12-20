function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

function validId(id) {
  return Number.isSafeInteger(id) && id > 0 && id <= 2147483647
}

function validate(body, fields, partial) {
  if (!body || Array.isArray(body) || typeof body !== 'object' ||
      !Object.keys(body).length || Object.keys(body).some(key => !fields.includes(key))) {
    fail(400, 'Expected fields from ' + fields.join(', '))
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
      if (key === 'description' && body[key].length > 5000) fail(400, 'Description too long')
      if (key === 'name' && body[key].length > 255) fail(400, 'Name too long')
    }
  }
}

module.exports = { fail, validate, validId }
