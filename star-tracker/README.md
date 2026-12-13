# Space Object Library API

A Star Tracker API for WDV442-O, built with Express, Sequelize and SQLite.

## Run locally

Use Node.js 24 and npm. From this directory run:

```sh
npm ci
npm test
npm start
```

The server listens on port 3000 and creates space.sqlite on first launch.
Set PORT or DB_FILE to change these defaults. Tests use temporary databases.

## Routes

| Collection | Single object | Relationship fields on create or PUT |
| --- | --- | --- |
| /galaxies | /galaxies/:id | None |
| /stars | /stars/:id | galaxyId (existing galaxy) |
| /planets | /planets/:id | starIds (array of distinct existing star IDs) |

GET a collection or item, POST to a collection, and PUT, PATCH or DELETE an item.
POST and PUT require name, size (positive integer), description and any relationship
fields above. PATCH only needs the fields that change. Size is a sample integer
for the assignment. The examples do not represent measured dimensions.

A galaxy can contain many stars. Stars and planets share the StarsPlanets join
table. Passing an empty starIds array clears the links. Deleting a star or planet
removes its links and preserves the other objects. Move or delete the stars
before deleting their galaxy.

## Example with a new database

These examples use curl 7.82 or newer. Run in a second terminal.

```sh
curl -i localhost:3000/galaxies --json '{"name":"Milky Way","size":100000,"description":"Barred spiral"}'
curl -i localhost:3000/stars --json '{"name":"Sun","size":10,"description":"Yellow dwarf","galaxyId":1}'
curl -i localhost:3000/planets --json '{"name":"Earth","size":1,"description":"Rocky","starIds":[1]}'
curl -i localhost:3000/planets/1
curl -i -X PATCH localhost:3000/planets/1 --json '{"description":"Rocky planet with oceans"}'
curl -i -X DELETE localhost:3000/planets/1
```

Successful creates return 201 with a Location header. Reads and updates return
200. Deletes return 204 with no body. Invalid fields and unknown relationship
IDs return 400, missing resources return 404, and a galaxy with stars returns
409 on deletion.
