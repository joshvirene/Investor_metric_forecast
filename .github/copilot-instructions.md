# Copilot Instructions for Revenue Projection App

## Project Overview
This is a React-based web application for generating revenue projections. The main app is located in the `revenue-projection-app/` directory and follows Create React App conventions. There is also a standalone script `Revenue Projection Generator.js` in the root directory.

## Key Directories & Files
- `revenue-projection-app/src/`: Main React source code (UI, logic)
- `revenue-projection-app/public/`: Static assets and HTML entry point
- `revenue-projection-app/package.json`: Dependency and script management
- `Revenue Projection Generator.js`: Standalone JS script (not part of React app)

## Build & Run Workflows
- **Install dependencies:**
  ```powershell
  cd revenue-projection-app; npm install
  ```
- **Start development server:**
  ```powershell
  npm start
  ```
- **Run tests:**
  ```powershell
  npm test
  ```
- **Build for production:**
  ```powershell
  npm run build
  ```
  Output is in `revenue-projection-app/build/`.

## Deployment Guidance
- Deploy the contents of the `build/` folder to your static hosting provider (e.g., Netlify, Vercel, GitHub Pages).
- See [Create React App deployment docs](https://facebook.github.io/create-react-app/docs/deployment) for platform-specific steps.

## Patterns & Conventions
- Uses [Tailwind CSS](https://tailwindcss.com/) for styling (see `devDependencies` in `package.json`).
- Data visualization is handled via `recharts` and UI icons via `lucide-react`.
- Testing uses the React Testing Library suite.
- No custom server-side code; all logic is client-side React.
- The standalone `Revenue Projection Generator.js` is not integrated with the React app and may require separate handling.

## Troubleshooting
- If `npm run build` fails to minify, see [troubleshooting guide](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify).
- For advanced configuration, refer to [Create React App advanced docs](https://facebook.github.io/create-react-app/docs/advanced-configuration).

## Example: Adding a Chart
- Use `recharts` components in `src/App.js` for new charts.
- Import as:
  ```js
  import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
  ```

## External Dependencies
- React 19.x
- Tailwind CSS
- Recharts
- Lucide React

---
**Update this file if you add new major dependencies, change build workflows, or introduce backend/server code.**
