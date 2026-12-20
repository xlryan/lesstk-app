CREATE TABLE IF NOT EXISTS daily_metrics (
  day TEXT NOT NULL, app TEXT NOT NULL, channel TEXT NOT NULL,
  engaged INTEGER NOT NULL DEFAULT 0, deep INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,app,channel)
);

CREATE TABLE IF NOT EXISTS source_metrics (
  day TEXT NOT NULL, source TEXT NOT NULL, app TEXT NOT NULL, target TEXT NOT NULL,
  engaged INTEGER NOT NULL DEFAULT 0, deep INTEGER NOT NULL DEFAULT 0,
  downloads INTEGER NOT NULL DEFAULT 0, converted INTEGER NOT NULL DEFAULT 0,
  outbound INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,source,app,target)
);

CREATE VIEW IF NOT EXISTS daily_sources AS
SELECT day, source, SUM(engaged) AS engaged_visits, SUM(deep) AS deep_visits,
  SUM(downloads) AS download_clicks, SUM(converted) AS converted_visits,
  ROUND(100.0 * SUM(converted) / NULLIF(SUM(engaged),0), 2) AS conversion_pct,
  SUM(CASE WHEN target='x' THEN outbound ELSE 0 END) AS x_clicks,
  SUM(CASE WHEN target='bluesky' THEN outbound ELSE 0 END) AS bluesky_clicks
FROM source_metrics GROUP BY day,source ORDER BY day DESC, engaged_visits DESC;
