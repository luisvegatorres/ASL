# Contacts API

From this directory, run `docker build -t asl-contacts .`, then `docker run --rm --name asl-contacts -p 8080:8080 asl-contacts`. In another terminal run `docker exec asl-contacts npx jest --runInBand --verbose` and `docker exec asl-contacts node verify.js`.

With Node 24, run `npm ci` and `npm start`. In another terminal run `npm test` and `node verify.js`. Restart the server before each Jest run to reset the in-memory contacts.

Swagger uses /contacts with size and first-name ordering. The CLI suite uses /v1/contacts with limit and ID ordering. Both accept page, sort, direction and the X-Filter-By, X-Filter-Operator and X-Filter-Value headers. The two additional sample contacts allow the suite to update and delete existing records.

The original CLI 1.5.7 test at line 265 awaits a GET for a deleted item. Axios rejects its expected 404 before the assertion on line 268. The independent verification uses fetch to check the redirect and missing resource directly.
