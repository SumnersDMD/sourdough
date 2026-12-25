# Sourdough

## Personal recipe books

Use Node 24.15+ or Node 26 and run `npm ci` on a new checkout. Run `npm start` and use http://127.0.0.1:3000 exactly. The local server uses SQLite and a generated secret in .local/. Treat this directory as private, including when syncing the workspace. Use test accounts here. Local accounts are separate from deployed accounts. Run `npm test` for API isolation and session checks.

Choose Customize recipe and create an account or sign in. Enter amounts for 1× and save. The original amounts are used when an input is cleared. To remove a personal version, restore original amounts, clear the note and save. Overrides match the group and original ingredient text. Changing that text in JSON will disconnect an old override. Notes stay attached to the recipe filename.

Saving and signing in require a connection. The offline cache contains only the shared recipes and application assets. A fresh offline launch shows the originals. Account notes are displayed in the recipe and included in prints while signed in. Checklists and batch selections stay on each device. Email verification and password recovery are not configured.

## Before publishing accounts

Use a dedicated PostgreSQL database. Set DATABASE_URL to the provider's TLS connection string, BETTER_AUTH_URL to the exact HTTPS production origin without a trailing slash, and BETTER_AUTH_SECRET to a long randomly generated secret (at least 32 bytes). Keep these in server environment settings only. Run `npm run migrate` once from a trusted shell with these variables set before enabling the production API. Use a separate database and origin for previews. The API requires the configured origin, so use one canonical domain. The static build does not run migrations. No account data is bundled into dist/.

## Shared recipes

Edit a file in recipes/ with VS Code. Keep each ingredient and instruction in its own quoted string. Copy an existing file to add a recipe, using lowercase letters, digits and hyphens for its filename. The filename determines its bookmark. Keep source as the matching photo filename. Clear review to "" after resolving questions.

Run `npm start` and open http://127.0.0.1:3000. Refresh after edits. Wait for “Available offline” before disconnecting. Opening dist/index.html directly skips service worker installation.

Batch size is remembered per recipe. Each size has its own checklist on this device. Reset checks clears only the displayed batch. Clearing site data removes saved checks and offline recipes. Only leading ingredient quantities are scaled. Times, temperatures, yields and amounts in directions or notes stay as written. The pizza formulas are alternatives, each multiplied by the selected factor.

After publication, open the HTTPS site in Safari and choose Share → Add to Home Screen. Enable Open as Web App when offered. Launch the installed app once online to load its offline copy. Keep screen awake requests a screen wake lock while the app is visible. It starts off each time you launch the app.

Unmarked weights were interpreted as grams, oven temperatures as Fahrenheit and standalone spoon or cup units as one. The notebook often skips mixing, proofing or baking directions. Review all entries before publication. Source filenames, notes and review text are visible in the app.

The connected Vercel project builds main using vercel.json and publishes dist/. The build generates HTML, icons, a manifest and a versioned service worker. Keep photos/ and dist/ untracked.

For a future Capacitor app, use dist as webDir and rebuild before syncing native projects. The app uses relative hash navigation and requires no server at runtime.
