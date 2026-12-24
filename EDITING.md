# Sourdough

Edit a file in recipes/ with VS Code. Keep each ingredient and instruction in its own quoted string. Copy an existing file to add a recipe, using lowercase letters, digits and hyphens for its filename. The filename determines its bookmark. Keep source as the matching photo filename. Clear review to "" after resolving questions.

Run `npm start` and open http://127.0.0.1:3000. Refresh after edits. Alternatively run `npm run build` and open dist/index.html directly. Checkmarks last for the browser tab where storage is available.

Unmarked weights were interpreted as grams, oven temperatures as Fahrenheit and standalone spoon or cup units as one. The notebook often skips mixing, proofing or baking directions. Review all entries before publication. Source filenames, notes and review text are visible in the app.

For Vercel, push the project to GitHub and import the repository with the Other preset. vercel.json selects the build command and dist directory. No secrets or external services are needed. Keep photos/ untracked. Only the generated HTML belongs in dist/.

For a future Capacitor app, use dist as webDir and rebuild before syncing native projects. The app uses relative hash navigation and requires no server at runtime.
