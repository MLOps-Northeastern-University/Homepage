# Homepage

The public landing page for MedNova, our Parkinson's monitoring system: what it does, how it works, the product, the model, and how patients get the app. It is meant for the Firebase Hosting site `mednova.web.app`.

> **Status:** live at https://mednova.web.app. The demo video plays on the page, and "Download for Android" fetches the CareLoop test build from this repo's latest release.

## What's on the page

- **Hero:** the pitch, with an animated timeline of a synthetic patient's day
- **A visit sees one hour:** a 24-hour strip, the clinic visit against the rest of the day
- **How it works:** wear the watch, tap a check-in, the care team sees the day
- **Explore a day:** the care portal's timeline on synthetic data, zoomable from the whole day down to single 10-second windows
- **The product:** the care team's overview, monitoring, and the patient app
- **The model:** what it measures, and how we test it
- **MLOps:** the product path and the model's lifecycle
- **Privacy and safety**, **Get CareLoop** (for patients), **Demo**, **Team**

Every patient on the page is synthetic. MedNova is not a medical device.

## Run it locally

It's plain HTML, CSS and JavaScript, with nothing to build. Serve `public/` with any static server:

```powershell
py -m http.server 5400 --bind 127.0.0.1 -d public
```

Then open <http://127.0.0.1:5400>.

## Deploy

```powershell
firebase deploy --only hosting --project <project-id>
```

`firebase.json` serves `public/`, caches images and fonts for a week, and sets basic security headers.

## Where things come from

| What | From |
|---|---|
| Portal screenshots | [Careportal](https://github.com/MLOps-Northeastern-University/Careportal) on its fake API, framed for the page |
| App screens | [AndroidApp](https://github.com/MLOps-Northeastern-University/AndroidApp) `docs/screenshots/` |
| Diagrams and the video placeholder | The organisation profile, [.github](https://github.com/MLOps-Northeastern-University/.github) |
| The charts | Drawn in the browser from a synthetic day (`public/app.js`) |
| Font | Atkinson Hyperlegible Next and Mono, SIL Open Font License (`public/assets/fonts/OFL.txt`) |

## Related repos

| Repo | Role |
|---|---|
| [Careportal](https://github.com/MLOps-Northeastern-University/Careportal) | Clinician web portal |
| [AndroidApp](https://github.com/MLOps-Northeastern-University/AndroidApp) | Patient app and watch app |
| [Backend](https://github.com/MLOps-Northeastern-University/Backend) | The API |
| [MLModel](https://github.com/MLOps-Northeastern-University/MLModel) | Data and model pipelines, and the inference engine |
| **Homepage** | This repo |

## Progress

| Date | Who | What | PR |
|---|---|---|---|
| 2026-12-06 | Sam Selvaraj | Live at mednova.web.app in the team's Firebase project. A new hero in the sign-in page's green, the day strip with the visit against the watch's day, a sun/moon theme switch, a phone layout with a menu and swipeable screenshots. The demo video plays on the page (YouTube), and Download for Android fetches the CareLoop test build from this repo's latest release | (this PR) |
| 2026-11-30 | Sam Selvaraj | The landing page: hero with an animated day, the visit-versus-day strip, how it works, a zoomable timeline, the product tour, the model, MLOps, privacy, getting the app, demo and team; light, dark and system themes; works on phones | — |
