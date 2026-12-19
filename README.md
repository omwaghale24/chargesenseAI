# ChargeSense AI

## Run locally

Use Node.js 24 and MongoDB. Install dependencies with `npm install`, start MongoDB, then run `npm run dev`.

Server settings are read from `.env.local` and `.env`. For a local MongoDB instance:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/chargesense
MONGODB_DB=chargesense
JWT_SECRET=<random-secret>
MANAGER_USERNAME=<manager-username>
MANAGER_PASSWORD=<manager-password>
```

Set `VITE_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` to enable Clerk sign-in. EV owner username/password login and registration also work without Clerk. To reconnect to MongoDB Atlas, set `MONGODB_URI` to the current Atlas connection string and `MONGODB_DB` to the intended database. Configure the same server settings in Vercel for deployment.

The configured Atlas cluster contains the application records in the `chargesense` database. The cluster name `chargesenceai` is separate from the database name. Run `npm run dev` for development or `npm run build` followed by `npm run preview` for a local production preview. Both serve the API endpoints. For new installations, `scripts/import_datasets.mjs` imports the private CSV sources described in that file when supplied.

Run `npm run build` to verify the production frontend build.
