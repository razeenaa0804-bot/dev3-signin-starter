# Dev3 Studio: sign-in practice task starter

This is a starting point for the practice task. The React frontend and the Node server are already connected, and a SQLite database is set up, so you can spend your time on the task rather than on setup.

You don't have to use it. If you'd rather set things up your own way (for example with Next.js), go ahead.

## What you need

- **Node.js 22.13 or newer.** Node 24 is recommended. Check with `node --version`. Download it from https://nodejs.org.
- **Git**, and a code editor such as VS Code.

## Getting started

```bash
npm install
npm run dev
```

Then open http://localhost:5173. If you see "Connected to the server", everything is working.

`npm run dev` starts both parts at once:

| Part | Address | What it is |
| --- | --- | --- |
| Client | http://localhost:5173 | The React app (built with Vite). Changes show up instantly. |
| Server | http://localhost:3001 | The Node.js API (built with Express). It restarts when you save a file. |

You can also run them separately, in two terminals, with `npm run dev:server` and `npm run dev:client`.

## Project structure

```
client/                 React frontend
  src/App.jsx           The page you see. Start here.
  src/api.js            Helper for calling the server
  vite.config.js        Forwards /api requests to the server
server/                 Node.js backend
  src/index.js          The Express app and its routes. Add your endpoints here.
  src/db.js             The SQLite connection. Create your tables here.
  data/                 The database file (app.db) is created here automatically
  .env.example          Optional settings. Copy to .env to use them.
```

## How the pieces connect

1. The React app calls something like `api('/api/health')`.
2. Vite's dev server forwards anything starting with `/api` to the Node server on port 3001.
3. Express handles the request, talks to SQLite if needed, and sends back JSON.

Because of step 2, the browser treats the frontend and backend as one site.

## The database

The database uses SQLite through Node's built-in `node:sqlite` module, so there's nothing extra to install. The database is a single file, `server/data/app.db`. It's created the first time the server starts and is ignored by git.

- **Starting fresh:** stop the server and delete `server/data/app.db`.
- **Looking inside:** install a viewer such as [DB Browser for SQLite](https://sqlitebrowser.org), or the SQLite extension for VS Code.
- **Docs:** https://nodejs.org/api/sqlite.html

You may see an `ExperimentalWarning` about SQLite when the server starts. That's normal and safe to ignore.

## What's included and what isn't

**Included:** a working connection between React and Node, JSON request handling, a database connection, an example table, and two example endpoints: `GET /api/health` and `POST /api/echo`.

**Not included:** anything to do with sign-in. There are no routes, pages, tables or libraries for it. Choosing the libraries and designing the flows is part of the task.

## When you're done

Push your work to GitHub and add these to this README:

- how to run your version, if anything changed
- anything we need to know to test it, such as which authenticator app you used for 2FA

The task brief explains what else to send.
