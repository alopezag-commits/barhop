# BarHop

Live site: https://barhop-zeta.vercel.app

BarHop helps you plan a bar crawl. Search a city to see its bars, pubs, beer gardens and nightclubs on a map, add the ones you want to visit to a crawl, and put them in order to plan your route. When you get to a bar you can check in with a rating and a comment. The home page shows recent check-ins and a chart of the most visited bars.

Bar and city data comes from the Geoapify API. Check-ins are stored in a Supabase database.

Created by Alfonso Lopez.

## Target Browsers

BarHop works on:

- Desktop: current versions of Chrome, Firefox, Safari and Edge
- iOS: Safari on iPhone and iPad
- Android: Chrome on phones and tablets

The layout adjusts for smaller screens.

## Documentation

See the [Developer Manual](#developer-manual) below, also available at [docs/developer-manual.md](docs/developer-manual.md).

---

# Developer Manual

## Overview

BarHop is a Node.js/Express app. `index.js` serves the front end from `public/` and provides the API under `/api`. The front end is plain HTML, CSS and JavaScript and uses two libraries from a CDN: Leaflet (map) and Chart.js (home page chart). The front end gets all of its data from the server's API using fetch. It never calls Supabase or Geoapify directly.

```
index.js            Express server and API routes
public/             Front end (index.html, about.html, crawl.html, css/, js/)
docs/schema.sql     SQL for the Supabase checkins table
vercel.json         Vercel configuration
```

## Installation

Requirements: Node.js 18 or newer (for the built-in `fetch`), a Supabase project and a Geoapify API key.

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/alopezag-commits/barhop.git
   cd barhop
   npm install
   ```

2. Create the database table. In the Supabase dashboard, open the SQL Editor, paste in `docs/schema.sql` and run it. This creates the `checkins` table and the policies that let the app read and add check-ins.

3. Create a `.env` file in the project root (see `.env.example`):

   ```
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_KEY=<Supabase anon key>
   GEOAPIFY_KEY=<Geoapify API key>
   PORT=3000
   ```

   The Supabase URL and anon key are under Project Settings in the Supabase dashboard. You can get a free Geoapify key at https://myprojects.geoapify.com.

## Running the Application

```bash
npm start
```

The app runs at http://localhost:3000. Use `npm run dev` to restart automatically when files change.

### Deploying to Vercel

1. Import the GitHub repository into Vercel.
2. Add `SUPABASE_URL`, `SUPABASE_KEY` and `GEOAPIFY_KEY` under Settings > Environment Variables.
3. Deploy. `vercel.json` routes all requests to `index.js`.

## Running Tests

There are no automated tests. To test the app by hand:

1. Start the server with `npm start` and open http://localhost:3000.
2. On the home page, make sure the chart and recent check-ins load.
3. On Plan a Crawl, search for a city (for example "Denver, CO"). Bars should show up in the list and on the map.
4. Add a few bars to your crawl, then reorder and remove some. The route and distance should update. Reload the page and the crawl should still be there.
5. Check in at a bar and make sure it shows up under Recent check-ins.

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/bars?city=&category=` | Bars in a city (Geoapify) |
| GET | `/api/checkins?city=` | Recent check-ins (Supabase) |
| POST | `/api/checkins` | Save a check-in (Supabase) |
| GET | `/api/stats` | Top 10 bars by number of check-ins (Supabase) |

Errors are returned as `{ "error": "message" }`.

### GET /api/bars

Looks up the city with the Geoapify Geocoding API, then finds up to 50 places in it with the Geoapify Places API. `city` is required and can include the state, for example `Denver, CO`. `category` is optional and can be `catering.bar`, `catering.pub`, `catering.biergarten` or `adult.nightclub`. If it's left out, all four are included.

```json
[{
  "id": "51677c04a3373f5a...",
  "name": "The Delorean",
  "address": "South Broadway, Denver, CO 80223, United States of America",
  "city": "Denver",
  "website": "https://denverdelorean.com",
  "latitude": 39.6848213,
  "longitude": -104.9877708
}]
```

Returns 400 if `city` is missing, an empty array if the city can't be found, and 500 if the request to Geoapify fails.

### GET /api/checkins

Returns the 20 most recent check-ins, newest first. `city` is optional and filters by city name. The crawl page uses it to show check-ins for the city you searched.

```json
[{
  "id": 1,
  "created_at": "2026-12-17T00:25:39.957801+00:00",
  "bar_id": "seed-stone-brewing",
  "bar_name": "Stone Brewing",
  "city": "San Diego",
  "visitor_name": "Alex",
  "rating": 5,
  "comment": "Great IPAs and a huge beer garden."
}]
```

### POST /api/checkins

Saves a check-in and returns it with status 201.

```json
{ "bar_id": "51677c04a3373f5a...", "bar_name": "The Delorean", "city": "Denver", "visitor_name": "Sam", "rating": 4, "comment": "Great jukebox." }
```

`bar_id`, `bar_name`, `visitor_name` and `rating` (1 to 5) are required. Returns 400 if any are missing or invalid.

### GET /api/stats

Returns the 10 bars with the most check-ins and their average rating. Used by the chart on the home page.

```json
[{ "bar_name": "Stone Brewing", "checkins": 2, "avg_rating": 4.5 }]
```

## Known Bugs

- There are no user accounts, so anyone can post a check-in under any name.
- Crawls are saved in the browser's local storage, so they can't be shared or opened on another device.
- Crawl distance is a straight line between stops, not a walking route.
- Geoapify data comes from OpenStreetMap and can be incomplete. Many bars have no website listed.
- Searches return at most 50 results.
- Check-ins are matched by city name (ignoring case), so "NYC" and "New York" are treated as different cities.
- `/api/stats` groups check-ins by bar name, so two different bars with the same name are counted together.
- `/api/stats` adds up check-ins on the server. Supabase returns at most 1,000 rows per request by default, so the stats will be wrong once the table is larger than that.

## Future Development

- Calculate stats in the database with a SQL view or function
- Add user accounts with Supabase Auth
- Save crawls to the database so they can be shared
- Show walking routes with the Geoapify Routing API
- Add rate limiting for check-ins
- Add automated tests
