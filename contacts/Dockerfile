FROM node:24-slim
WORKDIR /app
RUN npm install -g @jworkman-fs/wdv-cli@1.5.7
COPY package*.json ./
RUN npm ci
COPY server.js contacts.test.js verify.js ./
EXPOSE 8080
CMD ["npm","start"]
