import { useState, useEffect, useCallback } from 'react';
import './App.css';

const WEATHER_CODES = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Depositing rime fog',
  51: 'Light drizzle', 53: 'Moderate drizzle', 55: 'Dense drizzle',
  61: 'Slight rain', 63: 'Moderate rain', 65: 'Heavy rain',
  71: 'Slight snow', 73: 'Moderate snow', 75: 'Heavy snow',
  80: 'Slight rain showers', 81: 'Moderate rain showers', 82: 'Violent rain showers',
  95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with heavy hail',
};

function describeCode(code) {
  return WEATHER_CODES[code] || 'Unknown';
}

function formatTime(isoString) {
  return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState(null);
  const [coords, setCoords] = useState(null);
  const [weather, setWeather] = useState(null);
  const [units, setUnits] = useState('celsius');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchWeatherForCoords = useCallback(async (lat, lon, label, unit) => {
    setLoading(true);
    setError(null);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,surface_pressure` +
        `&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min` +
        `&temperature_unit=${unit}&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Weather lookup failed');
      const data = await res.json();
      setWeather(data);
      setCoords({ lat, lon });
      if (label) setPlace(label);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1`
      );
      const geoData = await geoRes.json();
      if (!geoData.results || geoData.results.length === 0) {
        throw new Error(`No location found for "${query}"`);
      }
      const { latitude, longitude, name, country } = geoData.results[0];
      await fetchWeatherForCoords(latitude, longitude, `${name}, ${country}`, units);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => fetchWeatherForCoords(pos.coords.latitude, pos.coords.longitude, 'Your location', units),
      () => {
        setError('Could not get your location');
        setLoading(false);
      }
    );
  };

  useEffect(() => {
    if (coords) {
      fetchWeatherForCoords(coords.lat, coords.lon, place, units);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units]);

  const sunProgress = (() => {
    if (!weather) return 0;
    const now = new Date();
    const sunrise = new Date(weather.daily.sunrise[0]);
    const sunset = new Date(weather.daily.sunset[0]);
    const total = sunset - sunrise;
    const elapsed = now - sunrise;
    return Math.min(1, Math.max(0, elapsed / total));
  })();

  return (
    <div className="station">
      <header className="station-header">
        <p className="eyebrow">Weather station</p>
        <h1>Field readout</h1>
      </header>

      <form className="search-row" onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Search a city…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit">Search</button>
        <button type="button" className="ghost" onClick={useMyLocation}>
          Use my location
        </button>
      </form>

      <div className="unit-toggle">
        <button
          className={units === 'celsius' ? 'active' : ''}
          onClick={() => setUnits('celsius')}
        >
          °C
        </button>
        <button
          className={units === 'fahrenheit' ? 'active' : ''}
          onClick={() => setUnits('fahrenheit')}
        >
          °F
        </button>
      </div>

      {loading && <p className="status">Reading instruments…</p>}
      {error && <p className="status error">{error}</p>}

      {weather && !loading && (
        <main className="reading">
          <p className="place-label">{place}</p>
          <div className="temp-display">
            <span className="temp-number">
              {Math.round(weather.current.temperature_2m)}°
            </span>
            <span className="condition">
              {describeCode(weather.current.weather_code)}
            </span>
          </div>

          <div className="sun-arc">
            <svg viewBox="0 0 200 100" width="100%" height="80">
              <path d="M 10 90 A 90 90 0 0 1 190 90" fill="none" stroke="var(--line)" strokeWidth="1" />
              <circle
                cx={10 + sunProgress * 180}
                cy={90 - Math.sin(sunProgress * Math.PI) * 80}
                r="5"
                fill="var(--sun)"
              />
            </svg>
            <div className="sun-labels">
              <span>{formatTime(weather.daily.sunrise[0])}</span>
              <span>{formatTime(weather.daily.sunset[0])}</span>
            </div>
          </div>

          <div className="gauge-grid">
            <div className="gauge">
              <span className="gauge-label">Feels like</span>
              <span className="gauge-value">{Math.round(weather.current.apparent_temperature)}°</span>
            </div>
            <div className="gauge">
              <span className="gauge-label">Humidity</span>
              <span className="gauge-value">{weather.current.relative_humidity_2m}%</span>
            </div>
            <div className="gauge">
              <span className="gauge-label">Wind</span>
              <span className="gauge-value">{Math.round(weather.current.wind_speed_10m)} km/h</span>
            </div>
            <div className="gauge">
              <span className="gauge-label">Pressure</span>
              <span className="gauge-value">{Math.round(weather.current.surface_pressure)} hPa</span>
            </div>
            <div className="gauge">
              <span className="gauge-label">High</span>
              <span className="gauge-value">{Math.round(weather.daily.temperature_2m_max[0])}°</span>
            </div>
            <div className="gauge">
              <span className="gauge-label">Low</span>
              <span className="gauge-value">{Math.round(weather.daily.temperature_2m_min[0])}°</span>
            </div>
          </div>
        </main>
      )}

      {!weather && !loading && !error && (
        <p className="status muted">Search a city or use your location to begin.</p>
      )}
    </div>
  );
}