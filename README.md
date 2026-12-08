# Scholera LMS — Modules and Announcements

A polished, responsive course workspace for **Scholera**, built with React, TypeScript, and Vite. The application focuses on the two academic workflows in the take-home brief:

- **Modules** for organizing readings, slide decks, documents, and videos
- **Announcements** for publishing class updates, drafts, scheduled posts, and attachments

The interface includes a visible Professor/Student role switch and realistic Week 14 course data.

## Screens

- **Modules:** Create, edit, delete, reorder, publish, search, and filter course modules and materials.
- **Announcements:** Compose, edit, pin, delete, draft, schedule, and publish announcements with delivery and read-state feedback.
- **Student mode:** A read-only course experience for finding materials and reading announcements on desktop or mobile.

## Built-in sample data

The initial course contains:

- 15 modules
- 120 materials
- 5 announcements
- 14 published modules
- One draft module
- Draft, published, pinned, and scheduled announcement scenarios

## Interactions

### Modules

- Create and edit module names, topics, and week information
- Move modules up or down
- Delete modules with confirmation
- Publish or unpublish modules
- Upload PDFs, presentations, documents, and videos
- Preview upload progress, unsupported-file errors, and retry states
- Search across all course materials or filter within the active module
- Filter materials by PDF, PPTX, DOCX, MP4, or link
- Download uploaded files from browser storage
- Remove materials from modules

### Announcements

- Create drafts, published posts, and scheduled posts
- Edit existing announcements
- Pin or unpin posts
- Delete posts with confirmation
- Attach a file name or upload a browser-local attachment
- View delivery progress to 200 students
- View audience read progress
- Mark posts as read in Student mode

## Professor and Student modes

Use the **Professor / Student** switch in the top-right corner.

- **Professor:** Full content-management controls
- **Student:** Read-only course view, downloadable materials, and announcement read actions
- Student mode hides draft modules and drafts/scheduled announcements

## Persistence

The app uses browser storage so changes survive refreshes:

- Course modules and announcements: `localStorage`
- Uploaded materials and announcement files: IndexedDB
- Student read IDs: `localStorage`

To restore the original sample course, clear the browser data for this site. This removes the saved `scholera-course-state-v1` value and the `scholera-course-files` IndexedDB database.

## Responsive behavior

- Desktop uses a fixed course sidebar and structured two-panel Modules workspace.
- Announcements use a clear, full-width post timeline.
- Mobile provides a compact role switch, slide-out course navigation, stacked module discovery, and accessible material actions.
- The layout has been checked at 375px width with no horizontal page overflow.

## Tech stack

- React 18
- TypeScript
- Vite
- Lucide React icons
- CSS
- Browser `localStorage`
- Browser IndexedDB

No backend or authentication service is required.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite, usually:

```text
http://localhost:5173
```

## Production build

```bash
npm run build
npm run preview
```

The production bundle is written to `dist/`.

## Deployment

This project can be deployed to any static host that supports a Vite build:

1. Run `npm run build`.
2. Publish the `dist/` directory.
3. Configure the host to serve `index.html` for page routes if SPA routing is introduced later.

Examples include Vercel, Netlify, GitHub Pages, Cloudflare Pages, or an institution-hosted static web server.

## Project structure

```text
.
├── src/
│   ├── App.tsx       # Application state and workflows
│   ├── main.tsx      # React entry point
│   └── styles.css    # Responsive visual system
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## Design choices

- Kept the light, high-contrast academic visual system suitable for classroom projection and daylight reading.
- Used a course-level sidebar and a clear role switch to keep Modules and Announcements connected.
- Added course-wide material search because Week 14 students commonly need to find a file without knowing its module.
- Excluded chat, dashboards, authentication screens, dark mode, gradients, glassmorphism, and decorative AI visuals to stay within the assignment scope.
