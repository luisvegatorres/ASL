const express = require('express')
const { contacts, filterContacts, sortContacts, Pager, validateContactData } = require('@jworkman-fs/asl')
const app = express()
app.use(express.json())
app.use(express.urlencoded({ extended: false }))

// Include two editable sample records beyond the package's last ID.
const book = [...contacts,
  { id: 324, fname: 'Maria', lname: 'Lopez', email: 'maria@example.org', phone: '407-555-0123', birthday: '1989-06-12' },
  { id: 325, fname: 'Luis', lname: 'Rivera', email: 'luis@example.org', phone: '407-555-0145', birthday: '1990-08-10' }
]
let nextId = Math.max(...book.map(c => c.id)) + 1
const fields = ['fname', 'lname', 'phone', 'email', 'birthday']
const router = express.Router()
app.use(['/contacts', '/v1/contacts'], router)

function check(condition, message) {
  if (!condition) throw Object.assign(new Error(message), { status: 400 })
}

router.get('/', (req, res) => {
  const { page = '1', size = req.query.limit ?? '10', direction = 'asc' } = req.query
  check(Number(req.query.size ?? req.query.limit ?? 10) <= 20, "Maximum page size is 20.")
  const versioned = req.baseUrl.startsWith('/v1/')
  const sort = req.query.sort ?? (versioned ? 'id' : 'fname')
  check([page, size].every(n => typeof n === 'string' && /^[1-9]\d*$/.test(n)), 'Use positive integers for page and size.')
  check(['asc', 'desc'].includes(direction) && [...fields, 'id'].includes(sort), 'Invalid sort or direction.')
  const [by, op, value] = ['By', 'Operator', 'Value'].map(key => req.get('X-Filter-' + key))
  let rows = book.slice()
  if ([by, op, value].some(v => v !== undefined)) {
    check(fields.includes(by) && ['eq','lt','lte','gt','gte'].includes(op) && value, 'Invalid filter headers.')
    rows = filterContacts(by, op, value, rows)
  }
  // The course sorter mutates its input, so only sort the request copy.
  sortContacts(rows, sort, direction)
  const pager = new Pager(rows, Number(page), Number(size))
  res.set({ 'X-Results-Total': rows.length, 'X-Page-Total': rows.length,
    'X-Page-Next': pager.next(), 'X-Page-Prev': pager.prev() })
  res.json(pager.results())
})

router.param('id', (req, res, next, id) => {
  check(/^[1-9]\d*$/.test(id), 'Invalid contact ID.')
  req.index = book.findIndex(c => c.id === Number(id))
  if (req.index < 0) return res.status(404).json({ message: 'Contact not found.' })
  next()
})

function readContact(body, id) {
  check(body && Object.keys(body).every(k => fields.includes(k) || (k === 'id' && body.id === id)), 'Unexpected field or ID.')
  check(fields.every(k => typeof body[k] === 'string' && body[k].trim()), 'Complete all contact fields.')
  validateContactData(body)
  check(!book.some(c => c.id !== id && c.email.toLowerCase() === body.email.toLowerCase()), 'Email already exists.')
  return body
}

router.get('/:id', (req, res) => res.json(book[req.index]))
router.post('/', (req, res) => {
  const data = readContact(req.body)
  const id = nextId++
  book.push({ ...data, id })
  res.redirect(303, req.baseUrl + '/' + id)
})
router.put('/:id', (req, res) => {
  const id = book[req.index].id
  book[req.index] = { ...readContact(req.body, id), id }
  res.redirect(303, req.baseUrl + '/' + id)
})
router.delete('/:id', (req, res) => {
  book.splice(req.index, 1)
  res.redirect(303, req.baseUrl)
})

app.use((err, req, res, next) => {
  const name = err.name
  const status = name === 'PagerOutOfRangeError' ? 416 :
    /^(Invalid|PagerLimit|NoContacts)/.test(name) ? 400 : err.status || 500
  res.status(status).json({ message: status === 500 ? 'Internal server error.' : err.message })
})
app.listen(8080, () => console.log('Contacts API listening on port 8080'))
