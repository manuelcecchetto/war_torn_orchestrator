Torn Ranked-War Webapp --- Simple MVP Doc (updated)
=================================================

Goal
----

A tiny, fast webapp to help our faction coordinate ranked wars on Torn. Members "clock in" with a **limited-access** API key. The app shows **chain** status, **current ranked war**, **enemy roster with statuses**, **member energy + battlestats**, and quick views for **hospital/travel/ETA/online**.

* * * * *

Features
--------

### 1) Clock-in

-   Members paste a **limited-access** API key.

-   On submit, backend calls `user?selections=basic,bars,battlestats` to validate and fetch initial data.

-   If the user's faction ≠ our faction, show an error.

-   Store key encrypted; display only last 4 chars.

### 2) Chain (Timeline + Countdown)

-   Display current chain number and a live countdown.

-   Data: `GET /faction/{ourFactionId}?selections=chain`

-   **Polling:** every **5s**

-   UI: chain badge, live countdown, mini timeline (last ~10 hits from `attacksfull`).

### 3) Current Ranked War

-   Display current ranked war for our faction.

-   Data: `GET /faction/{ourFactionId}/rankedwars?limit=1&offset=0`

-   **Polling:** every **5s**

-   UI: names, scores, status.

### 4) Enemy Roster (Full List + Status)

-   Full enemy member list with: Name, Level, **Status**, **Last Action**, **Travel info**, **Online dot**.

-   Data: `GET /faction/{enemyFactionId}?selections=basic`

-   **Polling:** every **2s**

#### 4.a Quick Views (tabs/filters)

Provide **one-click filters** at the top of the roster:

-   **Out of Hospital soon**

    -   Show enemies **currently in hospital** with a **countdown to out time** (ETA).

    -   Column: "Hosp until" + relative timer.

-   **Out of Hospital but Abroad**

    -   Show enemies flagged **Hospital → OK** transition while **Travel = true** (captured by polling deltas).

    -   Columns: "Status: OK (Abroad)", "Return ETA" (see Travel section).

-   **Travel Watch**

    -   Show enemies who **just started traveling**. For each:

        -   **Origin → Destination**

        -   **Fixed flight duration** (by destination)

        -   **Arrival ETA** (now + duration)

    -   Columns: "Route", "Duration", "Arrival ETA".

-   **Online (Green Dot)**

    -   Show enemies with **online** flag (from status/last action field exposed in the roster payload).

    -   Render a green dot next to name when online.

> The UI keeps these four views as **toggle chips** so users can quickly switch contexts.

### 5) Travel & Arrival Time (fixed per destination)

-   Maintain a **static map** in the backend of **destination → fixed flight duration** (e.g., Dubai 2h30m, Argentina 12h, etc.).

-   When a member's status indicates **Traveling** with a destination, compute **Arrival ETA = first seen traveling timestamp + fixed duration**.

-   Show both **absolute time** and a **live countdown** in the roster row and in the **Travel Watch** view.

### 6) Attacks Log (Timeline Source)

-   Show recent attacks to contextualize chain timeline.

-   Data: `GET /faction/{ourFactionId}?selections=attacksfull`

-   **Polling:** every **5s**

-   UI: ~10 latest entries with attacker/defender, result.

### 7) Member Energy & Battlestats

-   After clock-in, show current energy and battlestats.

-   Data: `GET /user?selections=bars,battlestats`

-   **Polling:** every **5s**

-   UI: energy bar; "Ready to hit" indicator when **≥ 25**.

* * * * *

Tech Stack
----------

-   **Frontend:** Vite + React (SPA)

-   **Backend:** Node.js (TypeScript) + Fastify (or Express)

-   **Data:** SQLite (WAL mode)

-   **Realtime:** SSE (Server-Sent Events) to push updates

* * * * *

Backend API Calls (our server)
------------------------------

-   Member validation + data\
    `GET https://api.torn.com/user/?selections=basic,bars,battlestats&key=<memberKey>`

-   Chain\
    `GET https://api.torn.com/faction/<ourFactionId>?selections=chain&key=<factionKey>`

-   Current ranked war\
    `GET https://api.torn.com/faction/<ourFactionId>/rankedwars?limit=1&offset=0&key=<factionKey>`

-   Enemy roster (statuses, travel, online)\
    `GET https://api.torn.com/faction/<enemyFactionId>?selections=basic&key=<factionKey>`

-   Attacks (for timeline)\
    `GET https://api.torn.com/faction/<ourFactionId>?selections=attacksfull&key=<factionKey>`

* * * * *

Backend Routes (our app)
------------------------

```
POST /api/clock-in
  body: { apiKey }
  → validate (user basic,bars,battlestats), store encrypted, return { userId, name, factionId, last4 }

POST /api/admin/faction-key
  body: { factionApiKey }
  → validate (faction basic), store encrypted

GET  /api/snapshots
  → { chain, rankedWar, enemyRoster, attacks }

GET  /api/me
  headers: member session
  → { bars, battlestats }

GET  /api/stream
  → SSE events: chain:update, war:update, roster:update, attacks:update

```

* * * * *

Polling Cadence
---------------

-   **/faction/chain:** every **5s**

-   **/faction/{id}/rankedwars (limit=1):** every **5s**

-   **/faction/{enemyId}/basic (roster):** every **2s**

-   **/faction/attacksfull:** every **5s**

-   **/user (bars,battlestats):** every **5s** per logged-in member

* * * * *

Minimal Data Model (SQLite)
---------------------------

```
users(
  id INTEGER PK,
  torn_user_id INT UNIQUE,
  name TEXT,
  api_key_enc BLOB,
  api_key_last4 TEXT,
  joined_at DATETIME
)

faction_config(
  faction_id INT PK,
  faction_api_key_enc BLOB,
  enemy_faction_id INT
)

snapshots(
  id INTEGER PK,
  type TEXT,                -- 'chain' | 'war' | 'roster' | 'attacks'
  payload JSON,
  created_at DATETIME
)

travel_cache(
  torn_user_id INT PRIMARY KEY,
  first_seen_traveling_at DATETIME,
  destination TEXT
)

```

* * * * *

Security
--------

-   Encrypt all API keys at rest (AES-GCM with server secret).

-   Never expose the **faction** key to the client.

-   Show only last 4 characters of any key.

-   "Delete my data" removes stored key and user record.

* * * * *

UI Outline
----------

**Clock-in Page**

-   API key input → validate → save → go to Dashboard.

**Dashboard**

-   **Top bar:** Chain number + live countdown; "Ready to hit" indicator (energy ≥ 25).

-   **Panels:**

    1.  **Current Ranked War** (brief)

    2.  **Enemy Roster** (table; updates every 2s) with quick-view chips:

        -   Out of Hospital soon

        -   Out of Hospital but Abroad

        -   Travel Watch (with Arrival ETA)

        -   Online (Green dot)

    3.  **Recent Attacks** (10 latest)

**Admin Page**

-   Save faction API key.

-   Show detected enemy faction ID (from ranked war).

* * * * *

Implementation Steps
--------------------

1.  Backend scaffold (Fastify + TS + SQLite).

2.  Clock-in route with validation and encrypted storage.

3.  Admin route to store faction key (validated).

4.  Pollers at **2s/5s** cadence; push updates via SSE.

5.  Dashboard UI with roster quick-view chips and travel ETA logic.

6.  Member panel showing energy + battlestats with 5s refresh.