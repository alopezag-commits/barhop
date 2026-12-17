const express = require('express');
const bodyParser = require('body-parser');
const supabaseClient = require('@supabase/supabase-js');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(express.static(__dirname + '/public'));

const supabase = supabaseClient.createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
const geoapifyKey = process.env.GEOAPIFY_KEY;

const allCategories = 'catering.bar,catering.pub,catering.biergarten,adult.nightclub';

app.get('/', (req, res) => {
  res.sendFile('public/index.html', { root: __dirname });
});

app.get('/about', (req, res) => {
  res.sendFile('public/about.html', { root: __dirname });
});

app.get('/crawl', (req, res) => {
  res.sendFile('public/crawl.html', { root: __dirname });
});

// Get bars in a city from Geoapify
app.get('/api/bars', async (req, res) => {
  const city = req.query.city;
  const category = req.query.category || allCategories;

  if (!city) {
    res.status(400).json({ error: 'City is required' });
    return;
  }

  try {
    // Step 1: look up the city to get its place id
    const geoUrl = `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(city)}&type=city&format=json&apiKey=${geoapifyKey}`;
    const geoResponse = await fetch(geoUrl);
    if (!geoResponse.ok) {
      res.status(500).json({ error: 'Could not look up that city' });
      return;
    }
    const geoData = await geoResponse.json();

    if (!geoData.results || geoData.results.length === 0) {
      res.json([]);
      return;
    }

    const placeId = geoData.results[0].place_id;

    // Step 2: search for bars inside that city
    const placesUrl = `https://api.geoapify.com/v2/places?categories=${encodeURIComponent(category)}&filter=place:${placeId}&limit=50&apiKey=${geoapifyKey}`;
    const placesResponse = await fetch(placesUrl);
    if (!placesResponse.ok) {
      res.status(500).json({ error: 'Could not get bars from Geoapify' });
      return;
    }
    const placesData = await placesResponse.json();

    const bars = [];
    for (const feature of placesData.features || []) {
      const p = feature.properties;
      if (!p.name) {
        continue;
      }
      bars.push({
        id: p.place_id,
        name: p.name,
        address: p.address_line2 || '',
        city: p.city || '',
        website: p.website || '',
        latitude: p.lat,
        longitude: p.lon,
      });
    }

    res.json(bars);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: 'Could not get bars from Geoapify' });
  }
});

// Get recent check-ins from Supabase
app.get('/api/checkins', async (req, res) => {
  let query = supabase.from('checkins').select('*').order('created_at', { ascending: false }).limit(20);

  if (req.query.city) {
    query = query.ilike('city', req.query.city);
  }

  const { data, error } = await query;

  if (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});

// Save a check-in to Supabase
app.post('/api/checkins', async (req, res) => {
  const barId = req.body.bar_id;
  const barName = req.body.bar_name;
  const city = req.body.city;
  const visitorName = req.body.visitor_name;
  const rating = parseInt(req.body.rating);
  const comment = req.body.comment;

  if (!barId || !barName || !visitorName || isNaN(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'bar_id, bar_name, visitor_name and a rating from 1 to 5 are required' });
    return;
  }

  const { data, error } = await supabase
    .from('checkins')
    .insert({
      bar_id: barId,
      bar_name: barName,
      city: city,
      visitor_name: visitorName,
      rating: rating,
      comment: comment,
    })
    .select();

  if (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
    return;
  }

  res.status(201).json(data[0]);
});

// Get the most checked-in bars for the home page chart
app.get('/api/stats', async (req, res) => {
  const { data, error } = await supabase.from('checkins').select('bar_name, rating');

  if (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
    return;
  }

  const totals = {};
  for (const checkin of data) {
    if (!totals[checkin.bar_name]) {
      totals[checkin.bar_name] = { bar_name: checkin.bar_name, checkins: 0, ratingSum: 0 };
    }
    totals[checkin.bar_name].checkins += 1;
    totals[checkin.bar_name].ratingSum += checkin.rating;
  }

  const stats = Object.values(totals).map((bar) => ({
    bar_name: bar.bar_name,
    checkins: bar.checkins,
    avg_rating: Math.round((bar.ratingSum / bar.checkins) * 10) / 10,
  }));

  stats.sort((a, b) => b.checkins - a.checkins);

  res.json(stats.slice(0, 10));
});

app.listen(port, () => {
  console.log(`BarHop is running on port ${port}`);
});

module.exports = app;
