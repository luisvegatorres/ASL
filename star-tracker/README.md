# Star Tracker

Browse and manage galaxies, stars and planets with Express, EJS and Sequelize.

## Run with Docker Desktop

From the star-tracker directory run `docker compose up --build` and open
http://localhost:3000. MariaDB starts before Express and persists in a named
volume. Stop with `docker compose down`. The Compose credentials are for this
local classroom demo only. The database has no published port.

## Local development

Use Node.js 22, run `npm install`, then `npm test` and `npm start`.
Without DATABASE_URL the app uses SQLite and adds a nullable image column
to existing Week 3 tables. DB_FILE and PORT override space.sqlite and 3000.
Docker uses a separate database. Tests never change the working library.

## Browser demonstration

Create a galaxy first, then a star in that galaxy and a planet orbiting the star.
Select several stars for a binary orbit or clear the checkboxes to unlink them.
Enter a positive integer for size and a nonblank name and description.
Choose a PNG, JPEG or WebP up to 2 MB. Images are stored with their records.
Edit a record without selecting a file to keep the current image.
Delete planets, stars and then galaxies. A galaxy with stars cannot be deleted.

To record the complete walkthrough in a dedicated Linux display with Chromium, install FFmpeg, Xvfb, xauth and xdotool, then run:

```sh
npm install --prefix demo playwright
demo/node_modules/.bin/playwright install chromium
xvfb-run -a -s "-screen 0 1440x900x24" node demo/record.js
```

The silent 30 fps MP4 recording is written to recordings/. The script uses an
in-memory database, demonstrates validation and checks all three collections.

## API

JSON requests take application/json. Browser navigation uses Accept: text/html.
HTML forms use multipart/form-data for uploads and POST to /:id/edit or
/:id/delete under each collection. Successful form changes redirect with 303.
For uploads use the image field and repeated starIds fields.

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
