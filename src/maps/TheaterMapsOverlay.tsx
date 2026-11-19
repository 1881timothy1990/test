import React, { useCallback, useEffect, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation, Crosshair, Globe, Play } from 'lucide-react';

export interface TheaterSector {
  id: 'industrial_belt' | 'southern_river' | 'woodland_border';
  name: string;
  regionLabel: string;
  coordinates: { lat: number; lng: number };
  terrainSummary: string;
  recommendedUnit: string;
}

export const THEATER_SECTORS: TheaterSector[] = [
  {
    id: 'industrial_belt',
    name: 'Pokrovsk Industrial Rail Axis',
    regionLabel: 'Pokrovsk-Myrnohrad E-50 Corridor · 48.28°N, 37.18°E',
    coordinates: { lat: 48.282, lng: 37.1758 },
    terrainSummary: 'Heavy marshaling yards, coking plant silos, terraced terrikon spoil heaps, and paved highway arteries.',
    recommendedUnit: 'T-64BV / T-80BVM + Mortar Smoke + Riflemen',
  },
  {
    id: 'southern_river',
    name: 'Antonivka Dnipro Crossing',
    regionLabel: 'Kherson-Antonivka M-14 Bridgehead · 46.67°N, 32.72°E',
    coordinates: { lat: 46.6712, lng: 32.7204 },
    terrainSummary: 'Wide Dnipro main channel chokepoints with concrete M-14 highway bridge and southern PMP pontoon crossing.',
    recommendedUnit: 'M2A2 Bradley + ATGM Overwatch + Paladin / Msta',
  },
  {
    id: 'woodland_border',
    name: 'Yunakivka Forest Frontier',
    regionLabel: 'Sumy H-07 Border Corridor · 51.12°N, 35.03°E',
    coordinates: { lat: 51.1165, lng: 35.0254 },
    terrainSummary: 'Dense northern pine canopy (-40% visibility), frontier customs post, ambush trenches, and logging tracks.',
    recommendedUnit: 'AT Teams + Recon Drone + Gepard / Tunguska',
  },
];

const SectorMarker: React.FC<{
  sector: TheaterSector;
  selected: boolean;
  onSelect: (sector: TheaterSector) => void;
}> = ({ sector, selected, onSelect }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(false);

  const handleClick = useCallback(() => {
    setInfoOpen(true);
    onSelect(sector);
  }, [onSelect, sector]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={sector.coordinates}
        title={sector.name}
        onClick={handleClick}
      >
        <Pin
          background={selected ? '#f59e0b' : '#2563eb'}
          borderColor={selected ? '#fef3c7' : '#bfdbfe'}
          glyphColor="#09090b"
          scale={selected ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={() => setInfoOpen(false)}>
          <div className="p-1 text-zinc-900 font-sans">
            <div className="font-bold text-sm">{sector.name}</div>
            <div className="text-xs text-amber-700 font-semibold mt-0.5">{sector.regionLabel}</div>
            <p className="text-xs text-zinc-700 mt-1">{sector.terrainSummary}</p>
            <div className="text-[11px] font-mono bg-zinc-100 px-1.5 py-1 rounded mt-1.5">
              Doctrine: {sector.recommendedUnit}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapsStatusOverlay: React.FC = () => {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/90 text-center p-4 z-10">
        <MapPin className="w-7 h-7 text-amber-500 mb-2" />
        <div className="text-xs font-bold text-amber-300">Google Maps Platform could not initialize.</div>
        <div className="text-[11px] text-zinc-400 mt-1">
          Verify key quota or use the operational sector cards on the right to deploy directly.
        </div>
      </div>
    );
  }
  return null;
};

export const TheaterMapsOverlay: React.FC<{
  selectedScenarioId?: string;
  onSelectScenario?: (scenarioId: TheaterSector['id']) => void;
  onDeploySector?: (scenarioId: TheaterSector['id']) => void;
}> = ({
  selectedScenarioId = 'industrial_belt',
  onSelectScenario,
  onDeploySector,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const activeSector =
    THEATER_SECTORS.find((s) => s.id === selectedScenarioId) ?? THEATER_SECTORS[0];
  const [focusedSector, setFocusedSector] = useState<TheaterSector>(activeSector);
  const [mapZoom, setMapZoom] = useState<number>(6);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>(activeSector.coordinates);

  useEffect(() => {
    const match = THEATER_SECTORS.find((s) => s.id === selectedScenarioId);
    if (match) {
      setFocusedSector(match);
      setMapCenter(match.coordinates);
    }
  }, [selectedScenarioId]);

  const handleSectorClick = (sector: TheaterSector) => {
    setFocusedSector(sector);
    setMapCenter(sector.coordinates);
    setMapZoom(11);
    onSelectScenario?.(sector.id);
  };

  const handleOverview = () => {
    setMapCenter({ lat: 48.8, lng: 33.8 });
    setMapZoom(6);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 h-full font-mono text-zinc-100">
      {/* Interactive Google Map Canvas + Clean Footer Control Strip */}
      <div className="lg:col-span-2 flex flex-col gap-2 h-full min-h-[340px]">
        <div className="relative flex-1 min-h-[290px] rounded-lg border border-zinc-800 overflow-hidden bg-zinc-950">
          {apiKey ? (
            <APIProvider apiKey={apiKey} language="en" region="UA" libraries={['marker']}>
              <MapsStatusOverlay />
              <GoogleMap
                mapId="DEMO_MAP_ID"
                center={mapCenter}
                zoom={mapZoom}
                onZoomChanged={(ev) => {
                  if (typeof ev.detail?.zoom === 'number') setMapZoom(ev.detail.zoom);
                }}
                onCenterChanged={(ev) => {
                  if (ev.detail?.center) setMapCenter(ev.detail.center);
                }}
                gestureHandling="greedy"
                disableDefaultUI={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {THEATER_SECTORS.map((sector) => (
                  <SectorMarker
                    key={sector.id}
                    sector={sector}
                    selected={focusedSector.id === sector.id}
                    onSelect={handleSectorClick}
                  />
                ))}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center">
              <Navigation className="w-8 h-8 text-amber-500 mb-2" />
              <div className="text-sm font-bold text-zinc-200">Theater Geospatial View Ready</div>
              <p className="text-xs text-zinc-400 mt-1 max-w-md">
                Select a combat sector on the right to inspect operational terrain coordinates and deploy directly into the zone.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/70 border border-zinc-800 rounded-md px-2.5 py-1.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOverview}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-blue-400" />
              <span>THEATER OVERVIEW (Z6)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSectorClick(focusedSector)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-950 hover:bg-zinc-800 border border-amber-600/70 text-[11px] font-bold text-amber-300 cursor-pointer whitespace-nowrap"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>FOCUS SECTOR (Z11)</span>
            </button>
          </div>
          <span className="text-[10px] text-zinc-400">
            ACTIVE AXIS: <b className="text-amber-300">{focusedSector.name.toUpperCase()}</b> ({focusedSector.coordinates.lat.toFixed(2)}°N, {focusedSector.coordinates.lng.toFixed(2)}°E)
          </span>
        </div>
      </div>

      {/* Sector Selector & Action Controls */}
      <div className="flex flex-col justify-between gap-2.5">
        <div className="space-y-2">
          <div className="text-[11px] font-bold tracking-wider text-amber-400 uppercase flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5" /> EASTERN FRONT SECTORS
          </div>

          {THEATER_SECTORS.map((sector) => {
            const isSelected = focusedSector.id === sector.id;
            return (
              <button
                key={sector.id}
                type="button"
                onClick={() => handleSectorClick(sector)}
                className={`w-full p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-amber-950/35 border-amber-500 text-zinc-100'
                    : 'bg-zinc-900/90 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-amber-300">{sector.name}</span>
                  <span className="text-[10px] text-zinc-400 tabular-nums">
                    {sector.coordinates.lat.toFixed(2)}°N, {sector.coordinates.lng.toFixed(2)}°E
                  </span>
                </div>
                <div className="text-[10px] text-zinc-400 mt-1 leading-snug">{sector.terrainSummary}</div>
                <div className="text-[10px] text-emerald-400 font-semibold mt-1">
                  Rec: {sector.recommendedUnit}
                </div>
              </button>
            );
          })}
        </div>

        {/* Direct Operational Actions */}
        <div className="space-y-2 pt-2 border-t border-zinc-800">
          {onDeploySector && (
            <button
              type="button"
              onClick={() => onDeploySector(focusedSector.id)}
              className="w-full py-2.5 px-3 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs tracking-wider uppercase flex items-center justify-center gap-1.5 cursor-pointer shadow"
            >
              <Play className="w-3.5 h-3.5" />
              <span>DEPLOY TO {focusedSector.name.split(' ')[0].toUpperCase()}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
