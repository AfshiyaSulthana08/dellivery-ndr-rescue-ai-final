# Dellivery NDR Rescue AI — Architecture

## 1. Overview
The application uses a separated frontend/backend deployment:
- **Frontend:** Static HTML, CSS, and JavaScript hosted on Vercel.
- **Backend:** Java Spring Boot REST service hosted on Railway.
- **Data:** The backend works with the project's NDR demo data and exposes summary, case-list, rescue-action, and assistant endpoints.

## 2. High-level architecture

```mermaid
flowchart TD
    U[Operations user] -->|Browser| V[Vercel-hosted frontend]
    V -->|HTTPS REST requests /api/*| R[Railway-hosted Spring Boot backend]
    R --> M[Metrics endpoint]
    R --> N[NDR cases endpoint]
    R --> C[Demo rescue action]
    R --> A[Assistant endpoint]
    M --> V
    N --> V
    C --> V
    A --> V
    V -->|Dashboard and case updates| U
```

## 3. Main components

| Component | Responsibility |
|---|---|
| Browser UI | Renders dashboard, NDR table, filters, and assistant chat |
| `index.html` | Defines frontend page structure |
| `style.css` | Provides visual styling |
| `app.js` | Handles UI events and calls backend REST API |
| Spring Boot application | Receives API requests and runs backend logic |
| Metrics API | Supplies dashboard totals and reason-wise counts |
| NDR API | Supplies NDR records and supports query/filter parameters |
| Resolve API | Handles demo action for marking a case as rescued |
| Assistant API | Accepts a user message and returns a reply/action/status |

## 4. Request flow

### Dashboard load
1. The user opens the Vercel frontend.
2. `app.js` calls `GET /api/metrics` on the Railway backend.
3. The backend returns dashboard metrics.
4. The frontend renders the totals and reason-wise summary.

### NDR case search and filtering
1. The user enters a search term or selects a reason.
2. `app.js` calls `GET /api/ndr` with parameters such as `q`, `reason`, and `limit`.
3. The backend returns matching records.
4. The frontend updates the NDR table.

### Mark a case as rescued
1. The user selects **Mark rescued** for a case.
2. The frontend sends `POST /api/cases/{id}/resolve`.
3. The backend processes the demo update.
4. The frontend refreshes the metrics and case list.

**Important:** This is a demo action. It does not write to a real courier platform or TMS.

### Assistant interaction
1. The user enters a message in the assistant panel.
2. The frontend sends `POST /api/assistant` with a JSON message.
3. The backend returns a reply, suggested action, and status.
4. The frontend displays the response.

## 5. API contract used by the frontend

| Method | Endpoint | Input | Purpose |
|---|---|---|---|
| GET | `/api/metrics` | None | Dashboard metrics |
| GET | `/api/ndr` | Optional `q`, `reason`, `limit` | NDR case list |
| POST | `/api/cases/{id}/resolve` | JSON action/status payload | Demo rescue update |
| POST | `/api/assistant` | JSON body containing `message` | Assistant response |

The frontend uses this backend base URL in `app.js`:

```javascript
const API_URL = "https://dellivery-ndr-rescue-ai-production.up.railway.app";
```

## 6. Deployment topology

```mermaid
flowchart LR
    GH[GitHub repository] -->|Frontend source| V[Vercel]
    GH -->|Backend source / configured deployment| R[Railway]
    B[User browser] -->|HTTPS| V
    V -->|HTTPS API calls| R
```

- Frontend URL: https://dellivery-ndr-rescue-ai-delta.vercel.app/
- Backend base URL: https://dellivery-ndr-rescue-ai-production.up.railway.app

The Vercel frontend and Railway backend are separate deployments. Updating frontend files and committing them to the connected GitHub branch triggers a Vercel deployment. Backend changes require the backend deployment workflow.

## 7. Data and safety considerations
- The project dataset analysis documents 2,000 NDR events and 300 sample conversations.
- Treat the dataset as sample/demo data unless its source and permissions explicitly authorize other use.
- Do not expose real customer names, phone numbers, addresses, or shipment identifiers in public repositories or screenshots.
- The current rescue action is a demo operation, not a real TMS update.
- Before production use, add authentication, authorization, input validation, secure logging, durable storage, monitoring, rate limiting, and verified integrations.

## 8. Known scope
This architecture describes the currently deployed demonstration: a browser-based frontend calling a Spring Boot REST backend. It does not claim a live courier integration, production messaging channel, or autonomous agent orchestration unless those are separately implemented and tested.
