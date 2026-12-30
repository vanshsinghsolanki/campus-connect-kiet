<div align="center">

<img src="assets/img/favicon.svg" alt="Campus Connect logo" width="76" height="76">

# Campus Connect

### Your campus network. One connected space.

**Discover people. Learn from seniors. Find opportunities. Stay connected.**

<p>
  <img src="https://img.shields.io/badge/Project-Individual%20Academic%20Project-4F46E5?style=for-the-badge" alt="Individual academic project">
  <img src="https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20JavaScript-7C3AED?style=for-the-badge" alt="HTML CSS JavaScript">
  <img src="https://img.shields.io/badge/Status-Phase%201%20Prototype-0891B2?style=for-the-badge" alt="Phase 1 prototype">
</p>

<p>
  <a href="https://vanshsinghsolanki.github.io/campus-connect-kiet/">Deployment URL</a> ·
  <a href="https://github.com/vanshsinghsolanki/campus-connect-kiet">Source Code</a> ·
  <a href="#-getting-started">Run Locally</a>
</p>

**An individual academic project** for Front End Web Development (**26CA205PCB**)  
Master of Computer Applications (MCA) · KIET Deemed to be University · 2026

</div>

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Campus Connect homepage preview" width="100%">
</p>

---

## ✦ Project at a glance

| | |
|---|---|
| **Project** | Campus Connect |
| **Project type** | Individual academic project |
| **Creator** | Vansh Singh Solanki |
| **Programme** | Master of Computer Applications (MCA) |
| **Institution** | KIET Deemed to be University |
| **Course** | Front End Web Development |
| **Course code** | 26CA205PCB |
| **Current phase** | KIET website with server-backed accounts and a static preview |
| **Primary technologies** | HTML5, CSS3, Vanilla JavaScript, Node.js and MongoDB |
| **Hosting target** | GitHub Pages for the preview, Node for the college portal |

> **Start here for student access.** The [college portal](server/README.md) requires a verified KIET Google account and staff approval. It needs [KIET configuration and hosting](docs/DEPLOYMENT_GUIDE.md) before launch. GitHub Pages hosts a separate fictional preview. Never put student records in this public repository.


---

## ✧ Navigate the project

| Section | Section | Section |
|:--|:--|:--|
| [Overview](#-overview) | [Problem & solution](#-problem--solution) | [Features](#-features) |
| [Screenshots](#-screenshots) | [User journey](#-user-journey) | [Architecture](#-architecture) |
| [Technology stack](#-technology-stack) | [Project structure](#-project-structure) | [Getting started](#-getting-started) |
| [Demo guide](#-demo-guide) | [Roadmap](#-roadmap) | [Limitations](#-scope--limitations) |
| [Individual project details](#-individual-project-details) | [Workflow](#-development-workflow) | [Credits](#-credits--references) |

---

## 📄 Project documents

Start with the frontend instructions below or follow the API guide to run the separate Node service.

| Document | Description | Link |
|---|---|---|
| **Project synopsis** | Individual submission version, revised from the earlier synopsis while preserving the project scope and technical details. | [Read synopsis](docs/Campus-Connect-Individual-Synopsis.md) |
| **Project presentation** | Campus Connect project slide deck (.pptx). | [View / download presentation](presentation/Campus-Connect-Presentation.pptx) |
| **Backend API** | Local setup, sign-in, staff review, tests and a file map. | [Open API guide](server/README.md) |
| **Backend roadmap** | Repository audit, current demo state and delivery order. | [Read roadmap](docs/BACKEND_ROADMAP.md) |

## 🎯 Overview

Campus Connect is a social-academic networking platform concept designed around the needs of students, seniors and alumni at KIET. It brings people discovery, mentorship-oriented connections, opportunities, learning resources and campus events into one organised interface.

Instead of depending entirely on scattered messages, informal groups and word of mouth, students can explore a searchable directory, view member profiles and browse curated sections for opportunities, resources and events.

### The idea

**One campus community. Multiple ways to grow.**

- Find seniors and alumni by department, batch, skills and verification status.
- Open a profile and choose Message to start a direct demo conversation.
- Discover internships, jobs, hackathons and certifications.
- Browse learning resources such as notes, roadmaps, courses and question papers.
- Explore campus events and try the registration and calendar experiences.

## 💡 Problem & solution

<table>
<tr>
<th width="50%">The problem</th>
<th width="50%">The proposed solution</th>
</tr>
<tr>
<td valign="top">

- Useful information is spread across multiple groups and channels.
- Students may not know which seniors or alumni to approach.
- Opportunities and learning resources can be difficult to discover later.
- There is no single searchable place for these campus connections.

</td>
<td valign="top">

- A central people directory with search and filters.
- Detailed profiles to help students discover relevant contacts.
- Dedicated spaces for opportunities and learning resources.
- An events area for campus activities and participation.

</td>
</tr>
</table>

---

## ✨ Features

The following features are implemented as **Phase 1 frontend experiences**. Actions that would normally require a server are demonstrations only.

<table>
<tr>
<th width="34%">Feature area</th>
<th>What the prototype includes</th>
</tr>
<tr>
<td><strong>👥 People directory</strong></td>
<td>Browse sample student, senior and alumni profiles. Search by keyword and filter by member type, verification status, department, batch and skill. Sorting and URL-synchronised filters are included.</td>
</tr>
<tr>
<td><strong>🪪 Member profiles</strong></td>
<td>Profile details with About, Experience, Skills and Activity tabs, plus direct demo messages and blocking.</td>
</tr>
<tr>
<td><strong>Public preview</strong></td>
<td>Try a fictional student profile without submitting an email address, password or ID document. Preview badges are illustrative.</td>
</tr>
<tr>
<td><strong>💼 Opportunities</strong></td>
<td>Browse internships, jobs, hackathons and certifications through category tabs, deadline indicators, saved items and demo Apply actions.</td>
</tr>
<tr>
<td><strong>📚 Resource library</strong></td>
<td>Browse sample notes, videos, e-books, roadmaps, question papers and courses with type, department and subject filters.</td>
</tr>
<tr>
<td><strong>📅 Campus events</strong></td>
<td>Browse events by type, mode and date; try the demo registration flow and export calendar entries as <code>.ics</code> files.</td>
</tr>
<tr>
<td><strong>🧑‍💻 My Profile dashboard</strong></td>
<td>Profile photo, completion meter, chats, saved items, activity and settings in a dashboard-style experience.</td>
</tr>
<tr>
<td><strong>🎨 Interface & accessibility</strong></td>
<td>Responsive layouts, light and dark themes, mobile navigation, toast messages, labelled forms, keyboard-friendly interactions and reduced-motion support.</td>
</tr>
</table>

**Additional pages:** About, Contact, FAQ, Privacy, Terms, Thank You, Coming Soon and custom 404 pages.

---

## 🖼️ Screenshots

A look at the current frontend prototype.

<table>
<tr>
<td width="50%">
<strong>Home page</strong><br>
<img src="docs/screenshots/home.jpg" alt="Campus Connect home page" width="100%">
</td>
<td width="50%">
<strong>People directory</strong><br>
<img src="docs/screenshots/people.jpg" alt="People directory with search and filters" width="100%">
</td>
</tr>
<tr>
<td>
<strong>Member profile</strong><br>
<img src="docs/screenshots/profile.jpg" alt="Member profile detail view" width="100%">
</td>
<td>
<strong>Opportunity detail</strong><br>
<img src="docs/screenshots/opportunity.jpg" alt="Opportunity detail view" width="100%">
</td>
</tr>
<tr>
<td>
<strong>My Profile dashboard</strong><br>
<img src="docs/screenshots/my-profile.jpg" alt="My Profile dashboard" width="100%">
</td>
<td>
<strong>Dark theme</strong><br>
<img src="docs/screenshots/dark-mode.jpg" alt="Campus Connect dark theme" width="100%">
</td>
</tr>
<tr>
<td colspan="2">
<strong>Mobile experience</strong><br>
<img src="docs/screenshots/mobile.jpg" alt="Campus Connect mobile interface screens" width="100%">
</td>
</tr>
</table>

---

## 🔄 User journey

The prototype is organised around a simple journey from discovery to participation.

```mermaid
flowchart TD
    A([Open Campus Connect]) --> B[Explore the home page]
    B --> C{Choose an activity}
    C --> D[Discover people]
    C --> E[Browse opportunities]
    C --> F[Explore resources]
    C --> G[View campus events]
    D --> H[Open a member profile]
    H --> I[Message directly or block]
    E --> J[View opportunity and try Apply]
    F --> K[Open a learning resource]
    G --> L[View event and try Register]
    I --> M([Continue exploring])
    J --> M
    K --> M
    L --> M
```

---

## 🏗️ Architecture

The current application uses a framework-free, layered frontend structure. HTML pages load shared scripts and a page-specific controller. The controllers use the shared `window.CC` namespace and its Promise-based service layer.

```mermaid
flowchart TB
    subgraph UI["Presentation layer"]
      A[HTML pages]
      B[Shared components]
      C[Page controllers]
    end
    subgraph CORE["Frontend core"]
      D[window.CC]
      E[CC.api service layer]
      F[CC.store and demo auth]
    end
    G[assets/js/data.js<br/>Sample data]
    H[(Browser localStorage)]
    A --> B
    A --> C
    B --> D
    C --> D
    D --> E
    D --> F
    E --> G
    F --> H
```

### Architecture notes

- **Separation of concerns:** sample data is kept in `assets/js/data.js`; page controllers handle page-specific behaviour.
- **Shared application namespace:** `window.CC` exposes utilities, UI helpers, forms, layout, demo state and the data service layer.
- **Promise-based service layer:** pages use `CC.api` methods rather than directly rendering from the sample-data file.
- **Browser-only demo persistence:** `CC.store` uses namespaced `localStorage` for demo activity and state.
- **Future integration point:** the service layer is intended to be the boundary for a future API-backed implementation.

---

## 🧰 Technology stack

| Area | Current implementation | Future work |
|---|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript | React may be evaluated |
| Styling & design | Custom CSS design system | Component-based UI system |
| Typography | Plus Jakarta Sans via Google Fonts | To be decided |
| Icons | Inline SVG icons | To be decided |
| Data | Static browser fixtures and a separate MongoDB directory | Review performance before rollout |
| Backend | Node.js, Express 5 and Mongoose | College deployment |
| Authentication | KIET Google sign-in and staff approval in the portal | Test live institutional sign-in |
| File storage | Optional scanned chat attachments in MongoDB | Validate scanning and storage capacity with KIET |
| Version control | Git and GitHub | Git and GitHub |
| Hosting | GitHub Pages deployment target | Vercel, Render or Railway may be evaluated |

---

## 📁 Project structure

The following is a simplified view of the repository's current structure.

```text
campus-connect-kiet/
├── index.html
├── campus-hub.html
├── messages.html
├── profile.html
├── my-profile.html
├── opportunities.html
├── resources.html
├── events.html
├── register.html
├── verify.html
├── login.html
├── about.html
├── contact.html
├── faq.html
├── privacy.html
├── terms.html
├── thank-you.html
├── coming-soon.html
├── 404.html
│
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── data.js
│   │   ├── app.js
│   │   ├── components.js
│   │   └── pages/
│   │       ├── home.js
│   │       ├── people.js
│   │       ├── profile.js
│   │       ├── my-profile.js
│   │       ├── opportunities.js
│   │       ├── resources.js
│   │       ├── events.js
│   │       └── login.js
│   └── img/
│       ├── favicon.svg
│       ├── brand/
│       └── avatars/
│
├── server/
│   ├── public/        Portal screens
│   ├── src/           Authentication, routes and database models
│   ├── test/          Automated tests
│   └── README.md      Setup and file map
├── docs/
│   └── screenshots/
│       ├── home.jpg
│       ├── people.jpg
│       ├── profile.jpg
│       ├── opportunity.jpg
│       ├── my-profile.jpg
│       ├── dark-mode.jpg
│       └── mobile.jpg
│
├── presentation/
│   └── Campus-Connect-Presentation.pptx
│
├── site.webmanifest
├── robots.txt
├── .nojekyll
└── README.md
```

---

## 🚀 Getting started

No package installation or build process is required for the current static frontend.

### Run both parts from this checkout

Use Node.js 24, npm and an internet connection for the first download. From the repository root, start the local student portal in a terminal.

```sh
cd server
npm ci --include=dev
npm run local
```

Open [Campus Connect](http://127.0.0.1:4000). Choose **Sign in → Asha Demo** in a regular window and **Sign in → Karan Demo** in an incognito window. Open **My Profile** to add optional professional links. In **Campus Hub**, search for each other, choose **Message** and try the supplied sample file. The practice database is temporary. No Google, Atlas or college credentials are needed. For phone access or a manual staff approval exercise, see the [local guide](server/README.md#local-practice).

Port 4000 runs the full KIET layout and backend together. For testing just the standalone GitHub Pages preview, use these optional commands from the repository root.

```sh
cd server
npm run preview
```

Open [the static website](http://127.0.0.1:5500). Its demo login, opportunities, events and resources are independent of the database-backed practice portal. Do not serve the entire checkout as a website.

---

## 🧪 Demo guide

| Demo item | How to try it |
|---|---|
| Explore profiles | Open **Campus Hub** and use the search and filters. |
| Profile interactions | Open a profile, choose Message, then try Block and Unblock. |
| Public preview | Choose **Open demo** and **Open sample profile**. |
| College access | Read the verification guide. The public demo cannot enroll students. |
| Events | Open an event and try Register or Add to Calendar. |
| Reset local demo activity | Open My Profile → Settings → **Reset demo activity**. |

> **Important:** These are demonstration flows. Do not enter real passwords, personal documents or sensitive information. Demo data and activity are stored in the browser, not in a secure production account.

---

## 🗺️ Roadmap

The [backend roadmap](docs/BACKEND_ROADMAP.md) breaks the second stage of the project into smaller phases.

```mermaid
flowchart LR
    A["Phase 1<br/>Frontend prototype"] --> B["Phase 2<br/>Backend & database"]
    B --> C["Authentication<br/>& file storage"]
    C --> D["Private messaging<br/>& blocking"]
    D --> E["Notifications<br/>& admin tools"]
```

### Backend progress

- [x] Protect directory reads and profile edits with server-side sessions.
- [x] Add KIET Google sign-in and staff approval, suspension and renewal.
- [x] Test the directory and admission rules with local MongoDB and a simulated provider.
- [ ] Verify live college sign-in in an approved test environment.
- [x] Allow college-verified alumni to publish mentor profiles and reply privately.
- [x] Send direct messages, block or unblock a member and authorize private downloads.
- [ ] Build real-time messaging and notifications.
- [ ] Extend the staff dashboard to content moderation.
- [ ] Allow authorised users to publish opportunities and resources.
- [ ] Evaluate a React-based frontend as the application grows.
- [x] Run API tests with an isolated MongoDB service in GitHub Actions.
- [ ] Add deployment checks and production security controls.

*Unchecked work is planned. The static frontend and API run independently.*

---

## 🔒 Scope & limitations

The Node server uses the KIET website, session-based navigation and private member APIs on one origin. The GitHub Pages build is a standalone sample preview.

- **College portal** requires a KIET-managed client, staff reviewer IDs, an isolated database and HTTPS hosting. It supports enrollment review, optional verified mentors, published listings and private direct messages. See [security limits](docs/SECURITY.md).
- **Public demo** uses fictional data in `assets/js/data.js`. Anyone with the URL can view these samples.
- **Campus Messages** in the preview stays in the browser. Portal messaging uses server sessions. File uploads remain off until a private scanner is configured.
- **Browser-local state** in the standalone preview means demo activity is stored in `localStorage` and is limited to the current browser environment.
- **Sample content:** profile names, biographies, images and listings are demonstration content, not a live institutional directory.

Campus Connect is an independent academic project created for learning and demonstration. It is not presented here as an officially operated or endorsed KIET platform.

---

## 👨‍💻 Individual project details

| Detail | Information |
|---|---|
| Project creator | **Vansh Singh Solanki** |
| Programme | Master of Computer Applications (MCA) |
| Institution | KIET Deemed to be University |
| Course | Front End Web Development |
| Course code | 26CA205PCB |
| Academic year | 2026 |
| Project type | Individual academic project |

### Development workflow

The project is maintained as an individual repository. Git is used to track changes and GitHub is used for source control and hosting.

Typical workflow:

1. Make a focused change to the project.
2. Run the website locally and test the affected pages.
3. Review the changed files with `git status`.
4. Commit the work with a clear message.
5. Push the changes to the GitHub repository.
6. Check the hosted version after deployment.

Example commands:

```bash
git status
git add README.md
git commit -m "Docs: redesign individual project README"
git push origin main
```

---

## 🙏 Credits & references

- **Sample profile portraits:** [Random User Generator](https://randomuser.me/) — sample portrait imagery used in the prototype.
- **Institutional identity asset:** KIET logo asset is included to identify the academic context of the project. KIET retains ownership of its institutional marks.
- **Typography:** [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans), served through Google Fonts.
- **Frontend documentation:** [MDN Web Docs](https://developer.mozilla.org/).
- **Accessibility reference:** [W3C Web Accessibility Initiative](https://www.w3.org/WAI/).
- **Design reference:** [Figma Help Center](https://help.figma.com/).
- **Version control:** [Git documentation](https://git-scm.com/doc).
- **Hosting reference:** [GitHub Pages documentation](https://docs.github.com/en/pages).
- **Backend references** include [Express](https://expressjs.com/) and [Mongoose](https://mongoosejs.com/docs/).

---

<div align="center">

### Built with curiosity, code and a campus-first idea 💜

**Campus Connect**  
An individual academic project by **Vansh Singh Solanki**  
MCA · KIET Deemed to be University · 2026

[Back to top](#campus-connect)

</div>
