# AI ScholarTwin — Production Deployment Guide: Vercel & Render

Comprehensive, step-by-step production deployment manual for deploying **AI ScholarTwin** with:
- **Frontend:** [Vercel](https://vercel.com/) (React 19 + Vite + Tailwind CSS SPA)
- **Backend:** [Render](https://render.com/) (Docker Containerized Spring Boot 3 + Java 17 + Tesseract OCR)
- **Database:** Cloud MySQL 8.x (e.g., [Aiven](https://aiven.io/), [Clever Cloud](https://www.clever-cloud.com/), [PlanetScale](https://planetscale.com/), or AWS RDS)
- **AI Intelligence & RAG:** Google Gemini 2.5 Flash API + MySQL Semantic Grounding
- **Storage:** Render Container Storage (Free tier) or Render Persistent Disk (Starter plan)

Repository: [https://github.com/Thanvika-gali/scholartwin-ai](https://github.com/Thanvika-gali/scholartwin-ai)

---

## Table of Contents
1. [Architecture Overview](#section-1--architecture-overview)
2. [Prerequisites & Account Setup](#section-2--prerequisites--account-setup)
3. [Cloud MySQL Database Setup](#section-3--cloud-mysql-database-setup)
4. [Backend Deployment on Render](#section-4--backend-deployment-on-render)
5. [Frontend Deployment on Vercel](#section-5--frontend-deployment-on-vercel)
6. [Cross-Origin Resource Sharing (CORS) Configuration](#section-6--cross-origin-resource-sharing-cors-configuration)
7. [Google Gemini AI Integration](#section-7--google-gemini-ai-integration)
8. [RAG and Vector Storage Infrastructure](#section-8--rag-and-vector-storage-infrastructure)
9. [Persistent Document Storage & Render Disks](#section-9--persistent-document-storage--render-disks)
10. [End-to-End Production Verification & Testing](#section-10--end-to-end-production-verification--testing)
11. [Troubleshooting Common Deployment Issues](#section-11--troubleshooting-common-deployment-issues)
12. [Production Limitations & Free-Tier Considerations](#section-12--production-limitations--free-tier-considerations)

---

## Section 1 — Architecture Overview

AI ScholarTwin operates as a decoupled, multi-tier cloud application:

```
                                      +-----------------------------------------+
                                      |             STUDENT BROWSER             |
                                      +-----------------------------------------+
                                           |                               |
                   Static Assets & HTML    |                               | REST API Requests & JWT
                   (HTTPS / Global CDN)    |                               | (Authorization: Bearer <token>)
                                           v                               v
                        +----------------------+               +---------------------------+
                        |    VERCEL (Edge)     |               |    RENDER (Web Service)   |
                        |                      |               |                           |
                        | React 19 + Vite SPA  |               | Spring Boot 3.4.3 (Java17)|
                        | Output: /dist        |               | Port: $PORT (10000)       |
                        | Fallback: index.html |               | Tesseract OCR 5.x         |
                        +----------------------+               +---------------------------+
                                                                     |       |       |
                                  +----------------------------------+       |       +-------------------------+
                                  | JDBC / SSL                               | REST API (HTTPS)                | Local I/O
                                  v                                          v                                 v
                     +---------------------------+             +---------------------------+     +---------------------------+
                     |      CLOUD MYSQL 8.X      |             |     GOOGLE GEMINI API     |     |     DOCUMENT STORAGE      |
                     |                           |             |                           |     |                           |
                     | - Users & Auth Credentials|             | - gemini-2.5-flash        |     | - Free: /app/uploads      |
                     | - Semesters & Courses     |             | - Contextual Grounding    |     | - Paid: /var/data/uploads |
                     | - Document Metadata       |             | - Memory & Career Insights|     |   (Render Persistent Disk)|
                     | - RAG Document Chunks     |             +---------------------------+     +---------------------------+
                     | - Quizzes & Revision Queue|
                     +---------------------------+
```

### Key Components:
- **Client (Vercel):** Single Page Application served from Vercel's global CDN. Routes outside `/api/` are routed to `/index.html` via `vercel.json` rewrites. All API requests use `VITE_API_BASE_URL` pointing directly to Render.
- **Server (Render):** Multi-stage Docker container running Eclipse Temurin JRE 17 with pre-installed `tesseract-ocr` and `tesseract-ocr-eng`. Dynamically binds to Render's assigned runtime `$PORT`.
- **Database (Cloud MySQL):** Managed MySQL 8.x database. Hibernate `ddl-auto: update` automatically initializes tables (`users`, `semesters`, `subjects`, `documents`, `document_chunks`, `dsa_problems`, etc.) non-destructively upon first connection.
- **RAG Engine:** Native MySQL-backed vector retrieval and text chunk storage with strict tenant isolation (`user_id`). Does not require external vector databases (e.g. Pinecone).
- **OCR Engine:** Headless Tesseract CLI pre-compiled inside the container runtime image for scanned document text extraction.

---

## Section 2 — Prerequisites & Account Setup

Before starting deployment, prepare the following accounts and resources:

1. **GitHub Account:** Repository hosted at `https://github.com/Thanvika-gali/scholartwin-ai` with latest code.
2. **Render Account:** Sign up at [render.com](https://render.com/). Connect your GitHub account.
3. **Vercel Account:** Sign up at [vercel.com](https://vercel.com/). Connect your GitHub account.
4. **Cloud MySQL Database:** An external MySQL 8 instance. Recommended free/low-cost cloud MySQL providers:
   - [Aiven for MySQL](https://aiven.io/mysql) (Free trial / generous credit)
   - [Clever Cloud](https://www.clever-cloud.com/) (Free MySQL add-on)
   - [PlanetScale](https://planetscale.com/) or [Supabase](https://supabase.com/) / [AWS RDS]
5. **Google AI Studio API Key:** Free API key generated at [https://aistudio.google.com/](https://aistudio.google.com/).

---

## Section 3 — Cloud MySQL Database Setup

The backend connects to MySQL via standard JDBC.

### Step 3.1: Provision the Database Instance
1. Log in to your cloud database provider (e.g., Aiven or Clever Cloud).
2. Create a new **MySQL 8.0** service.
3. Note the connection parameters provided by the dashboard:
   - **Host:** e.g., `mysql-381a9f-myorg.aivencloud.com`
   - **Port:** e.g., `12345`
   - **Database Name:** Create a database named `ai_scholartwin`
   - **Username:** e.g., `avnadmin` or `scholartwin_user`
   - **Password:** A strong generated password
   - **SSL Mode:** Required (`sslMode=REQUIRED` or `useSSL=true`)

### Step 3.2: Construct the Spring JDBC Connection URL
Format your `SPRING_DATASOURCE_URL` using the template below:

```
jdbc:mysql://<HOST>:<PORT>/ai_scholartwin?useSSL=true&requireSSL=true&allowPublicKeyRetrieval=true&serverTimezone=UTC
```

*Example for Aiven:*
```
jdbc:mysql://mysql-xxxx.aivencloud.com:19876/ai_scholartwin?sslMode=REQUIRED&serverTimezone=UTC
```

### Step 3.3: Schema Initialization Safety
- **No manual table DDL execution required:** Spring Boot's JPA configuration is set to `spring.jpa.hibernate.ddl-auto=update`. When the backend starts, Hibernate verifies the schema and automatically creates all 20+ tables, foreign keys, and indexes without dropping existing data.
- **Character Encoding:** Ensure the database default character set is `utf8mb4` with collation `utf8mb4_unicode_ci` (standard on modern MySQL).

---

## Section 4 — Backend Deployment on Render

Deploy the backend as a **Web Service** on Render using Docker.

### Option A: 1-Click Blueprint (Recommended)
The repository includes a ready-to-use [`render.yaml`](render.yaml) file at the root.
1. On Render Dashboard, click **New +** > **Blueprint**.
2. Select your repository `Thanvika-gali/scholartwin-ai`.
3. Render reads `render.yaml` and displays the configured service `ai-scholartwin-backend`.
4. Fill in the prompted values:
   - `SPRING_DATASOURCE_URL`
   - `SPRING_DATASOURCE_USERNAME`
   - `SPRING_DATASOURCE_PASSWORD`
   - `GEMINI_API_KEY`
5. Click **Apply**.

### Option B: Manual Web Service Setup
1. On Render Dashboard, click **New +** > **Web Service**.
2. Choose **Build and deploy from a Git repository**.
3. Select `Thanvika-gali/scholartwin-ai`.
4. Configure the service settings:

| Setting | Value |
| :--- | :--- |
| **Name** | `ai-scholartwin-backend` |
| **Region** | Oregon (USA) or Frankfurt (EU) |
| **Branch** | `main` |
| **Root Directory** | `backend` |
| **Runtime** | `Docker` |
| **Dockerfile Path** | `Dockerfile` |
| **Instance Type** | `Free` (or `Starter` if attaching Persistent Disk) |

5. Under **Health Check Path**, enter:
   ```
   /actuator/health
   ```
6. Under **Environment Variables**, add the following keys:

| Environment Variable | Required | Recommended Production Value |
| :--- | :---: | :--- |
| `SPRING_PROFILES_ACTIVE` | **Yes** | `prod` |
| `SPRING_DATASOURCE_URL` | **Yes** | `jdbc:mysql://<HOST>:<PORT>/ai_scholartwin?useSSL=true&serverTimezone=UTC` |
| `SPRING_DATASOURCE_USERNAME` | **Yes** | Your database username |
| `SPRING_DATASOURCE_PASSWORD` | **Yes** | Your database password |
| `JWT_SECRET` | **Yes** | 64-char hex or 32+ char secret string (Render can generate this) |
| `JWT_EXPIRATION_MS` | No | `86400000` (24 hours) |
| `CORS_ALLOWED_ORIGINS` | **Yes** | `https://*.vercel.app` (or your specific Vercel URL) |
| `GEMINI_API_KEY` | Optional | Your Google Gemini API key from AI Studio |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` |
| `DOCUMENT_STORAGE_DIR` | No | `/app/uploads/documents` |
| `OCR_ENABLED` | No | `true` |
| `TESSERACT_PATH` | No | `/usr/bin/tesseract` |
| `OCR_LANGUAGE` | No | `eng` |
| `MANAGEMENT_HEALTH_SHOW_DETAILS` | No | `when-authorized` |

7. Click **Create Web Service**.
8. Wait for the Docker build to complete (approx. 3–5 minutes).
9. Copy your public Render backend URL (e.g. `https://ai-scholartwin-backend.onrender.com`).

---

## Section 5 — Frontend Deployment on Vercel

Deploy the React SPA frontend to Vercel.

### Step 5.1: Create Project on Vercel
1. Log in to [vercel.com](https://vercel.com/) and click **Add New...** > **Project**.
2. Import the Git repository `Thanvika-gali/scholartwin-ai`.
3. In the **Configure Project** screen, configure:

| Configuration | Value | Notes |
| :--- | :--- | :--- |
| **Framework Preset** | `Vite` | Vercel automatically detects Vite |
| **Root Directory** | `frontend` | Click **Edit** and choose `frontend` |
| **Build Command** | `npm run build` | Default |
| **Output Directory** | `dist` | Default |
| **Install Command** | `npm install` | Default |

### Step 5.2: Configure Environment Variables
Under **Environment Variables**, add:

| Key | Value | Purpose |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `https://ai-scholartwin-backend.onrender.com` | Base URL of your Render backend (**no trailing slash**) |

*(Note: `VITE_API_URL` is also supported as an alias).*

### Step 5.3: Deploy
1. Click **Deploy**.
2. Vercel runs `npm run build` and deploys the static files to its global CDN.
3. Once finished, Vercel gives you your production URL (e.g., `https://scholartwin-ai.vercel.app`).
4. Direct routing and page reloads on `/learning`, `/career`, `/dsa`, `/twin` work immediately because [`frontend/vercel.json`](frontend/vercel.json) rewrites all non-API paths to `index.html`.

---

## Section 6 — Cross-Origin Resource Sharing (CORS) Configuration

Because the frontend is hosted on `vercel.app` and the backend is on `onrender.com`, browsers send CORS preflight (`OPTIONS`) requests before making authenticated API requests.

### Default Built-In Handling:
In `backend/src/main/resources/application-prod.yml` and `SecurityConfig.java`:
- The backend automatically permits `https://*.vercel.app` by default pattern matching.
- Preflight `OPTIONS` requests are explicitly permitted by Spring Security without authentication checks.
- Credentials (`Authorization: Bearer <token>`) are enabled.

### Updating to Your Exact Production Domain:
Once you have your final Vercel domain or custom domain (e.g. `https://scholartwin.com`):
1. In the **Render Dashboard**, open your `ai-scholartwin-backend` service.
2. Go to **Environment** > Edit `CORS_ALLOWED_ORIGINS`.
3. Set it to your exact domain(s), separated by commas:
   ```
   CORS_ALLOWED_ORIGINS=https://scholartwin-ai.vercel.app,https://scholartwin.com
   ```
4. Render will restart the service with the updated origins immediately.

---

## Section 7 — Google Gemini AI Integration

AI ScholarTwin uses **Google Gemini 2.5 Flash** for:
- AI Twin chat conversations with context grounding.
- Resume extraction, ATS score computation, and role readiness recommendations.
- Academic study roadmap suggestions and quiz question generation.

### Configuration Steps:
1. Visit [Google AI Studio](https://aistudio.google.com/) and create a free Gemini API key.
2. In Render Dashboard > Environment Variables, add:
   - `GEMINI_API_KEY`: `<your_gemini_api_key>`
   - `GEMINI_MODEL`: `gemini-2.5-flash` (default)
3. **Graceful Fallback:** If `GEMINI_API_KEY` is not set or quota is exhausted, the application automatically falls back to its deterministic rule-based academic engine without throwing 500 errors.

---

## Section 8 — RAG and Vector Storage Infrastructure

The Retrieval-Augmented Generation (RAG) architecture in AI ScholarTwin is self-contained:
1. **Document Chunking:** When a PDF or DOCX file is uploaded, `DocumentProcessingService` extracts text and chunks it into semantic segments (default 1,000 chars with 150-char overlap).
2. **Chunk Persistence:** Segments are stored in the MySQL `document_chunks` table linked to `document_id` and `user_id`.
3. **Grounding & Retrieval:** When querying the AI Twin (`/api/intelligence/twin/chat`), `AiTwinChatService` queries relevant document chunks using the student's authenticated user identity (`findByUserAndKeyword` and `findByDocumentIdAndUserAndKeyword`).
4. **Tenant Isolation:** A student can only ever retrieve chunks from their own uploaded documents.
5. **No External Vector DB Required:** No setup or recurring subscription for Pinecone, Weaviate, or Milvus is necessary. Everything resides securely in your Cloud MySQL instance.

---

## Section 9 — Persistent Document Storage & Render Disks

### Storage Architecture:
When files are uploaded:
- Resumes are validated and stored in `FileStorageService`.
- Study materials (PDFs, DOCX) are validated (magic number inspection, extension check, 100MB limit) and stored in `DOCUMENT_STORAGE_DIR`.
- Files are saved with cryptographically secure UUID filenames preventing path traversal (`UUID.randomUUID() + "." + extension`).

### Render Storage Tiers:

#### 1. Free Tier (Container Ephemeral Storage)
- **Path:** `/app/uploads/documents`
- **Behavior:** Files uploaded while the instance is running are stored directly on the container's virtual disk.
- **Limitation:** On Render's Free tier, the container spins down after 15 minutes of inactivity. When it spins back up or restarts, newly created container files are reset. Extracted database text, chunks, and metadata remain in MySQL, but the raw binary PDF file will be missing.

#### 2. Paid Tier with Render Persistent Disk (Production Recommended)
- To persist raw PDF downloads across container reboots, upgrade the Render instance to the **Starter** plan ($7/mo) and attach a Persistent Disk:
  1. In Render Dashboard > **Disks**, click **Add Disk**.
  2. **Name:** `scholartwin-docs`
  3. **Mount Path:** `/app/uploads/documents`
  4. **Size:** 10 GB ($2.50/mo)
  5. Click **Save Changes**.
- Uploaded documents will persist indefinitely regardless of server redeployments or container restarts.

---

## Section 10 — End-to-End Production Verification & Testing

Perform the following smoke tests on your deployed live system:

### 1. Backend Health Check
Open in browser:
```
https://<YOUR-RENDER-BACKEND>.onrender.com/api/health
```
**Expected Response:**
```json
{
  "status": "UP",
  "database": "CONNECTED",
  "timestamp": "2026-11-30T10:15:00Z"
}
```

### 2. Frontend Access & SPA Navigation
1. Open `https://<YOUR-VERCEL-APP>.vercel.app/`. Verify the landing page loads cleanly.
2. Click **Sign In** and navigate to `/login`.
3. Refresh the page at `https://<YOUR-VERCEL-APP>.vercel.app/learning`.
   - **Verification:** The page should reload properly without returning a 404 Not Found error.

### 3. User Registration & JWT Authentication
1. Click **Get Started** and register a new test user account.
2. Confirm you are logged in and redirected to the student dashboard.
3. Open browser DevTools > Network tab. Verify that the request was made to `https://<YOUR-RENDER-BACKEND>.onrender.com/api/auth/register` with status `200 OK` and a JWT token was returned.

### 4. Semester & Course Creation
1. Navigate to **My Learning** (`/learning`).
2. Add a new semester (e.g. *Semester 1*).
3. Add a course (e.g. *Operating Systems, CS301, 4 Credits*).
4. Verify that the semester bar and course card render without page flickers.

### 5. Document Upload & OCR
1. In My Learning > Semesters & Courses or Study Materials, click **+ Upload Document**.
2. Select a PDF file (up to 100MB). Select the semester and subject.
3. Observe the upload modal:
   - **Byte progress bar:** 0% -> 100%.
   - **Processing state:** Shows animated spinner and polling updates.
   - **Completion card:** Shows extracted page count, study chunks, and OCR status.
4. Verify that the document appears in the materials list without a full page reload.

### 6. AI Twin Chat & RAG Grounding
1. Navigate to **AI Twin** (`/twin`).
2. Send a greeting (*"Hello!"*). Verify a natural greeting reply.
3. Ask a question related to your uploaded document.
4. Verify the response contains citations referencing the uploaded document.

### 7. DSA Tracker & Spaced Revision
1. Navigate to **DSA Practice** (`/dsa`). Log a problem attempt.
2. Verify the problem appears in the solved queue.

---

## Section 11 — Troubleshooting Common Deployment Issues

| Symptom | Probable Root Cause | Resolution |
| :--- | :--- | :--- |
| **CORS Error in Browser Console:** `Access to fetch at ... blocked by CORS policy` | Frontend domain not in backend `CORS_ALLOWED_ORIGINS`. | In Render dashboard, set `CORS_ALLOWED_ORIGINS` to `https://<your-app>.vercel.app` or `https://*.vercel.app` and redeploy. |
| **404 Not Found on Vercel Page Refresh** | Missing Vercel SPA rewrite. | Ensure [`frontend/vercel.json`](frontend/vercel.json) exists with rewrite to `/index.html`. |
| **Render Build Fails:** `pom.xml not found` | Build context is incorrect. | In Render Settings, set **Root Directory** to `backend`. |
| **Render Deploy Fails:** `Application failed to respond on port 8080` | Render assigned port `$PORT` (e.g. 10000) was ignored. | Verified fixed: Spring Boot binds to `server.port=${PORT:8080}`. |
| **Database Connection Fails:** `Access denied for user` | Invalid credentials in `SPRING_DATASOURCE_PASSWORD` or `SPRING_DATASOURCE_USERNAME`. | Double-check cloud database credentials in Render environment variables. |
| **Database Connection Fails:** `Communications link failure` | Cloud database requires SSL or host/port is blocked. | Append `?sslMode=REQUIRED` (or `?useSSL=true`) to the JDBC URL. Ensure your cloud DB allows external connections (IP allowlist `0.0.0.0/0`). |
| **First Request Takes 30–50 Seconds** | Render Free Tier instance spin-up from idle sleep. | Normal behavior on Render Free tier (spins down after 15 min idle). Upgrade to Starter ($7/mo) for 24/7 always-on service. |
| **Document Upload 413 Payload Too Large** | File exceeds maximum request limits. | Backend limit is configured to `DOCUMENT_MAX_FILE_SIZE=100MB`. Ensure file is under 100MB. |

---

## Section 12 — Production Limitations & Free-Tier Considerations

### 1. Render Free Tier Spinning Down
- Render's Free tier spins down instances after 15 minutes of inactivity.
- The initial wake-up request can take 30–60 seconds while the container initializes.
- Once awake, the application responds in sub-second times.
- **Production Solution:** Upgrade Render service to **Starter plan ($7/month)** to keep the instance running 24/7 without cold starts.

### 2. Document Persistence on Free Tier
- As noted in Section 9, free Render instances do not have persistent disk storage. Uploaded files exist only during container lifetime.
- Extracted text, quiz questions, and study chunks remain permanently in MySQL.
- **Production Solution:** Add a 10 GB Render Persistent Disk for $2.50/month.

### 3. Vercel Free Tier (Hobby Plan)
- Vercel's Hobby plan provides 100 GB bandwidth per month and generous edge requests, which is more than sufficient for thousands of active students.
- Commercial or enterprise scale may require Vercel Pro ($20/seat/month).

### 4. Cloud MySQL Free Tier Limits
- Free MySQL instances (e.g. Aiven, Clever Cloud) typically offer 5–20 concurrent connections and 1–5 GB of storage.
- Connection pooling is tuned in `application-prod.yml` to `maximum-pool-size: 10` and `minimum-idle: 2` to operate comfortably within these limits.

---

## Ready for Production
With the frontend configured for Vercel, the backend containerized for Render, and Cloud MySQL managing structured and semantic data, AI ScholarTwin is completely prepared for a resilient, production deployment.
