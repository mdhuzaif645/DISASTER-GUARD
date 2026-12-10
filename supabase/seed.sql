-- DisasterGuard Initial Reference Seed Data
-- Note: Demo alerts/shelters are explicitly flagged is_demo = true so they are never mixed with verified official alerts.

INSERT INTO public.integration_settings (key, display_name, enabled, config, status_message)
VALUES
  ('imd_weather_adapter', 'IMD / Meteorological Alert Adapter', FALSE, '{"provider":"India Meteorological Department (Configurable Webhook)","pollIntervalMinutes":15}'::jsonb, 'Configured as inactive adapter; awaiting official API endpoint credentials.'),
  ('ndma_cap_adapter', 'NDMA Common Alerting Protocol (CAP) Feed', FALSE, '{"protocol":"CAP v1.2 XML","endpoint":""}'::jsonb, 'Standby adapter; no external CAP feed URL configured.'),
  ('gemini_ai_assistant', 'Gemini Disaster Preparedness Assistant', TRUE, '{"model":"gemini-4-hydrogen","languages":["en","kn","hi"]}'::jsonb, 'Server-side Gemini API configured via environment variable.'),
  ('demo_mode', 'College Presentation Demo Mode', TRUE, '{"allowRoleSwitching":true,"isolatedDataset":true}'::jsonb, 'Demo mode enabled with isolated simulated data.')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.preparedness_guides (slug, category, title, before_steps, during_steps, after_steps, kit_items, precautions, avoid_actions, source_name, source_url, reviewed_at)
VALUES
  (
    'floods',
    'Flood',
    'Flood Preparedness & Response Guide',
    '["Identify elevated ground and municipal relief shelters near your residence.","Store drinking water in sealed containers and keep waterproof pouches for critical IDs.","Clear household storm drains and inspect electrical circuit breakers."]'::jsonb,
    '["Move immediately to higher floors or designated shelters when water rises.","Disconnect main electrical supply if water enters living spaces.","Monitor official radio or municipal advisories continuously."]'::jsonb,
    '["Do not return home until local authorities declare the area structurally safe.","Boil or chlorinate tap water until municipal supply safety is confirmed.","Photograph property damage for insurance and relief verification."]'::jsonb,
    '["3-day clean drinking water supply (3L per person/day)","Waterproof torch and spare batteries","First aid pouch with antiseptic and ORS packets","Copies of Aadhaar/ID and medical prescriptions in sealed sleeve","Whistle and portable power bank"]'::jsonb,
    '["Keep emergency helpline numbers (112, 1078) accessible offline.","Prepare an evacuation bag for elderly or mobility-impaired family members."]'::jsonb,
    '["Never walk or drive through moving floodwater (15 cm can knock down an adult).","Do not touch fallen power lines or wet electrical switches."]'::jsonb,
    'National Disaster Management Authority (NDMA) Flood Guidelines',
    'https://ndma.gov.in/Natural-Hazards/Floods',
    '2026-10-15'
  ),
  (
    'earthquakes',
    'Earthquake',
    'Earthquake Drop, Cover & Hold Guide',
    '["Anchor heavy bookshelves, water heaters, and cupboards to wall studs.","Identify safe indoor spots under sturdy tables away from glass windows.","Practice family Drop, Cover, and Hold On drills quarterly."]'::jsonb,
    '["Drop to hands and knees, Cover head and neck under a sturdy desk, Hold On until shaking stops.","If outdoors, move into an open space away from buildings, trees, and streetlights.","If in a vehicle, pull over safely away from flyovers and bridges."]'::jsonb,
    '["Expect aftershocks and evacuate damaged masonry buildings calmly via stairs.","Check for gas leaks by smell; never light matches or switches if suspected.","Use SMS or check-ins rather than voice calls to keep networks clear."]'::jsonb,
    '["Sturdy closed-toe shoes beside every bed","Dust masks and heavy-duty work gloves","Battery-powered flashlight and emergency whistle","First aid kit and essential 7-day medications"]'::jsonb,
    '["Know the location of gas, water, and main electrical shutoff valves."]'::jsonb,
    '["Never use elevators during or immediately after an earthquake.","Do not stand in doorways or run outside while walls are actively shaking."]'::jsonb,
    'National Disaster Management Authority (NDMA) Earthquake Safety',
    'https://ndma.gov.in/Natural-Hazards/Earthquakes',
    '2026-10-15'
  ),
  (
    'cyclones',
    'Cyclone',
    'Cyclone & Severe Coastal Wind Guide',
    '["Trim weak tree branches near roofs and secure loose outdoor tin sheets or planters.","Charge power banks, keep battery radios ready, and stock dry non-perishable rations."]'::jsonb,
    '["Stay indoors away from windows; shelter in a small interior hallway or reinforced room.","Do not go outside during the calm eye of the cyclone — strong winds resume suddenly."]'::jsonb,
    '["Await official all-clear before leaving shelters.","Watch for uprooted power cables, weakened trees, and contaminated water."]'::jsonb,
    '["AM/FM battery radio","Non-perishable dry foods and 3-day water reserve","Tarpaulin sheet, rope, and heavy-duty tape"]'::jsonb,
    '["Follow coastal evacuation orders early before roads become impassable."]'::jsonb,
    '["Avoid coastal shorelines and low-lying tidal creeks during cyclone watch/warning."]'::jsonb,
    'NDMA Cyclone Management Guidelines',
    'https://ndma.gov.in/Natural-Hazards/Cyclone',
    '2026-10-15'
  ),
  (
    'landslides',
    'Landslide',
    'Landslide Awareness & Slope Safety Guide',
    '["Monitor hillside cracks, leaning trees, or sudden muddy springs after prolonged heavy rain.","Plan uphill or lateral evacuation routes perpendicular to potential mudflow paths."]'::jsonb,
    '["Evacuate immediately if you hear rumbling rocks, cracking timber, or see rapid slope movement.","Curl into a tight ball protecting your head if escape is impossible."]'::jsonb,
    '["Stay clear of the slide area due to secondary collapse risk.","Report damaged roads or blocked culverts to municipal officials."]'::jsonb,
    '["Sturdy footwear, helmet or head protection, rain gear, and emergency whistle","High-visibility vest and headlamp"]'::jsonb,
    '["Keep drainage channels on hill slopes unobstructed."]'::jsonb,
    '["Never cross active mudflows or undercut steep wet embankments."]'::jsonb,
    'NDMA Landslide Risk Management Guidelines',
    'https://ndma.gov.in/Natural-Hazards/Landslides',
    '2026-10-15'
  ),
  (
    'wildfires',
    'Wildfire',
    'Wildfire & Smoke Protection Guide',
    '["Clear dry leaves and brush at least 10 meters around structures.","Keep N95 masks for smoke inhalation protection."]'::jsonb,
    '["Evacuate immediately when ordered; close all vents and windows before leaving.","If trapped in a vehicle, park in a cleared area away from dense brush and stay low."]'::jsonb,
    '["Do not re-enter burned areas until fire officials confirm hot spots are extinguished."]'::jsonb,
    '["N95 particulate masks, goggles, cotton clothing, and drinking water"]'::jsonb,
    '["Back your vehicle into the driveway facing the exit road during high fire danger."]'::jsonb,
    '["Never attempt to outrun an upslope wildfire on foot."]'::jsonb,
    'National Fire & Disaster Preparedness Standards',
    'https://ndma.gov.in',
    '2026-10-15'
  ),
  (
    'heatwaves',
    'Heatwave',
    'Heatwave & Heatstroke Prevention Guide',
    '["Install reflective window shades and stock oral rehydration salts (ORS).","Identify cool municipal shelters or air-conditioned public centers nearby."]'::jsonb,
    '["Stay indoors between 11:00 and 16:00; drink water regularly even without thirst.","Wear loose light-colored cotton clothing and cover your head outdoors."]'::jsonb,
    '["Watch for dizziness, confusion, or cessation of sweating (heatstroke) and seek urgent medical care."]'::jsonb,
    '["ORS sachets, insulated water bottles, wide-brimmed hat, damp cooling towel"]'::jsonb,
    '["Check frequently on elderly neighbors, outdoor workers, and infants."]'::jsonb,
    '["Never leave children or pets inside parked vehicles even for a minute.","Avoid alcohol, excessive caffeine, and high-protein heavy meals at peak heat."]'::jsonb,
    'NDMA Heatwave Action Plan Guidelines',
    'https://ndma.gov.in/Natural-Hazards/Heat-Wave',
    '2026-10-15'
  ),
  (
    'severe-storms',
    'Severe storm',
    'Severe Thunderstorm & Lightning Guide',
    '["Unplug sensitive electronics and check surge protection before storms arrive.","Bring loose balcony items indoors."]'::jsonb,
    '["Follow the 30-30 lightning rule: stay indoors for 30 minutes after the last thunder.","Avoid plumbing, corded landlines, and open metal frames during lightning."]'::jsonb,
    '["Report fallen utility poles and avoid flooded underpasses."]'::jsonb,
    '["Flashlight, surge-protected power bank, first aid kit"]'::jsonb,
    '["If caught outdoors with no shelter, crouch low in a dry depression away from tall isolated trees."]'::jsonb,
    '["Never shelter under isolated tall trees or open metallic sheds during lightning."]'::jsonb,
    'NDMA Thunderstorm & Lightning Safety',
    'https://ndma.gov.in/Natural-Hazards/Thunderstorms-Lightning',
    '2026-10-15'
  ),
  (
    'tsunamis',
    'Tsunami',
    'Tsunami Coastal Evacuation Guide',
    '["Identify coastal evacuation routes leading to ground at least 30 meters above sea level or 3 km inland."]'::jsonb,
    '["If you feel a strong coastal earthquake or see sudden sea recession, evacuate inland on foot immediately without waiting for sirens."]'::jsonb,
    '["Stay on high ground for hours; tsunami waves arrive in multiple surges over many hours."]'::jsonb,
    '["Grab-and-go waterproof backpack, sturdy shoes, whistle, water, and ID copies"]'::jsonb,
    '["Wait for official maritime all-clear before returning to coastal zones."]'::jsonb,
    '["Never go to the beach to watch receding water or incoming waves."]'::jsonb,
    'INCOIS / NDMA Tsunami Preparedness Guidelines',
    'https://ndma.gov.in/Natural-Hazards/Tsunami',
    '2026-10-15'
  )
ON CONFLICT (slug) DO NOTHING;

-- Clearly marked Simulated Demo Alerts & Shelters (is_demo = true)
INSERT INTO public.alerts (title, category, severity, description, affected_area, safety_instructions, source_name, verification_status, publication_status, is_demo, geo_lat, geo_lng, radius_km, expires_at)
VALUES
  (
    '[DEMO] Urban Waterlogging & Heavy Rainfall Watch — South Bengaluru Corridor',
    'Heavy rainfall',
    'Warning',
    'Simulated college presentation alert: Heavy convective rainfall forecast across Kanakapura Road, Raghuvanahalli, and low-lying lake basins over the next 6 hours.',
    'Kanakapura Road / Raghuvanahalli / Talaghattapura',
    'Avoid waterlogged underpasses, keep mobile devices charged, and monitor official municipal updates.',
    'DisasterGuard Demo Simulator (Simulated)',
    'simulated_demo',
    'published',
    TRUE,
    12.8856,
    77.5453,
    8.5,
    NOW() + INTERVAL '24 hours'
  ),
  (
    '[DEMO] Heatwave Advisory — Afternoon Peak Temperature',
    'Heatwave',
    'Advisory',
    'Simulated college presentation alert: Daytime temperatures projected 4°C above seasonal average between 12:00 and 16:00.',
    'Bengaluru Urban & Surrounding Districts',
    'Hydrate regularly with ORS/water, reschedule strenuous outdoor tasks, and check on vulnerable elderly residents.',
    'DisasterGuard Demo Simulator (Simulated)',
    'simulated_demo',
    'published',
    TRUE,
    12.9716,
    77.5946,
    25.0,
    NOW() + INTERVAL '48 hours'
  );

INSERT INTO public.shelters (name, category, address, latitude, longitude, contact_phone, capacity, occupancy, availability_status, services, accessibility_features, operating_status, verification_status, source_name, is_demo)
VALUES
  (
    'K S Institute of Technology Campus Civic Relief Hall (Demo)',
    'Emergency Shelter',
    '14, Raghuvanahalli, Kanakapura Main Road, Bengaluru 560109',
    12.8806,
    77.5446,
    '112 / Demo Desk',
    350,
    85,
    'Open',
    '["Drinking Water","First Aid Desk","Backup Power","Charging Station"]'::jsonb,
    'Wheelchair ramp at main block, ground-floor triage access',
    'Demo Active',
    'simulated_demo',
    'DisasterGuard Demo Dataset (Simulated)',
    TRUE
  ),
  (
    'Raghuvanahalli Community Health & Triage Center (Demo)',
    'Hospital',
    'Kanakapura Main Road, Near Metro Station, Bengaluru 560062',
    12.8872,
    77.5489,
    '108 / Demo Triage',
    120,
    42,
    'Open',
    '["Emergency Trauma","Oxygen Support","Ambulance Bay","Pharmacy"]'::jsonb,
    'Step-free emergency entrance and elevator',
    'Demo Active',
    'simulated_demo',
    'DisasterGuard Demo Dataset (Simulated)',
    TRUE
  ),
  (
    'Jayanagar Municipal Relief & Supply Hub (Demo)',
    'Relief Center',
    '4th Block Civic Complex, Jayanagar, Bengaluru 560011',
    12.9250,
    77.5838,
    '1078 / Demo Hub',
    500,
    190,
    'Limited',
    '["Dry Rations","Water Tankers","Blankets","Family Tracing Desk"]'::jsonb,
    'Accessible restrooms and ground-level registration',
    'Demo Active',
    'simulated_demo',
    'DisasterGuard Demo Dataset (Simulated)',
    TRUE
  );
