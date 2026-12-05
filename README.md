# SmartMail — Intelligent Email Spam Detection Platform (Pure MERN)

SmartMail connects to a user's Gmail account via **OAuth 2.0** and the **Gmail API**, lets users define **custom keywords** to filter or flag emails, and calculates exact **Spam vs. Ham probabilities** using **Multinomial Naive Bayes** with Laplace smoothing — built entirely on the **MERN stack** (MongoDB, Express.js, React, Node.js).

## Architecture

- **Frontend (`client/`):** React + Vite dashboard with Google sign-in, custom keyword manager, filter mode toggle, spam threshold slider, probability bars, and expandable email previews.
- **Backend (`server/`):** Express.js API handling [Google OAuth 2.0 for Web Server Applications](https://developers.google.com/identity/protocols/oauth2/web-server), [Gmail API (Node.js)](https://developers.google.com/workspace/gmail/api/quickstart/nodejs) via `googleapis`, custom keyword filtering, and a pure-JavaScript Multinomial Naive Bayes engine (`server/src/ml/naiveBayes.js`).
- **Database:** MongoDB (via Mongoose) stores each user's saved custom keywords, filter mode, and threshold. If `MONGODB_URI` is left blank during local testing, the server automatically falls back to in-memory storage so you can demo immediately.

---

## 1. Prerequisites

- **Node.js 18+** and `npm`
- **Google Cloud Console project** with the Gmail API enabled
- **MongoDB Atlas** free cluster (optional for quick local testing, recommended for deployment)

## 2. Google Cloud OAuth 2.0 Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project named `SmartMail`.
2. Go to **APIs & Services -> Library**, search for **Gmail API**, and click **Enable**.
3. Go to **Google Auth platform -> Branding / Audience**, set App Name to `SmartMail`, select **External**, and add your Gmail address under **Test users**.
4. Under **Data Access / Scopes**, add `https://www.googleapis.com/auth/gmail.readonly`.
5. Go to **Clients -> Create Client**, choose **Web application**, and add this Authorized Redirect URI:
   - Local dev: `http://localhost:5000/auth/google/callback`
6. Copy the **Client ID** and **Client Secret** into `server/.env`.

## 3. Run Locally

### Backend (`server/`)

```bash
cd server
cp .env.example .env
# Edit server/.env and paste GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and optional MONGODB_URI
npm install
npm run dev
```

### Frontend (`client/`)

Open a second terminal:

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser and click **Connect Gmail with Google**.

## 4. Deploy for Free (Render + Vercel)

1. Push this folder to a GitHub repository (verify `.env` is ignored).
2. **Deploy Backend on [Render](https://render.com/docs/free):**
   - Create a new **Web Service** pointing to your repo with Root Directory `server`.
   - Build Command: `npm install` | Start Command: `npm start`
   - Add Environment Variables: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (`https://<your-render-app>.onrender.com/auth/google/callback`), `CLIENT_URL` (`https://<your-vercel-app>.vercel.app`), `SESSION_SECRET`, `MONGODB_URI`, and `NODE_ENV=production`.
3. **Deploy Frontend on Vercel:**
   - Import the same repo with Root Directory `client` (Framework: Vite).
   - Add Environment Variable: `VITE_API_URL=https://<your-render-app>.onrender.com`.
4. **Update Google Cloud Redirect URI:**
   - Add `https://<your-render-app>.onrender.com/auth/google/callback` to **Authorized redirect URIs** in Google Cloud Console.

smartmail- Intelligent Gmail spam detection website. In this website you can customize your own spam keywords and decide emails are spam or ham according your preference.
