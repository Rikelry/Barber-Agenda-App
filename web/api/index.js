// Vercel Serverless Function: expõe o servidor Express compilado sob /api/*.
const app = require('../server-dist/infra/http/app').default;

module.exports = app;
