import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup } from 'react-simple-maps'
import world110m from 'world-atlas/countries-110m.json'
import type { SignalItem } from '@/types/signals'

interface WorldMapProps {
  signals: SignalItem[]
  selectedId?: string
  onSelect: (signal: SignalItem) => void
}

const geography = world110m as unknown as Parameters<typeof Geographies>[0]['geography']

export default function WorldMap({ signals, selectedId, onSelect }: WorldMapProps) {
  const mappedSignals = signals.filter((signal) => signal.coordinates)

  return (
    <div className="relative overflow-hidden rounded-[1.4rem] border border-[#d8d4d0] bg-white/80 shadow-[1px_1px_6px_-1px_rgb(0_0_0/8%)]">
      <div className="absolute left-4 top-4 z-10 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-xs font-medium text-[#555] backdrop-blur-md">
        {mappedSignals.length} 个地理信号 · 点击标记查看详情
      </div>
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 118 }}
        width={760}
        height={420}
        className="h-auto w-full"
      >
        <ZoomableGroup center={[12, 18]} zoom={1} minZoom={1} maxZoom={4}>
          <Geographies geography={geography}>
            {({ geographies }) =>
              geographies.map((geo) => (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  className="map-geography"
                />
              ))
            }
          </Geographies>
          {mappedSignals.map((signal) => {
            const isSelected = signal.id === selectedId
            const [longitude, latitude] = signal.coordinates ?? [0, 0]
            return (
              <Marker key={signal.id} coordinates={[longitude, latitude]} onClick={() => onSelect(signal)}>
                <g className="cursor-pointer">
                  <circle
                    r={isSelected ? 8 : 5}
                    fill={isSelected ? '#142161' : '#d41515'}
                    stroke="#ffffff"
                    strokeWidth={1.6}
                    className="transition-all duration-200"
                  />
                  <circle r={isSelected ? 16 : 11} fill={isSelected ? '#142161' : '#d41515'} opacity={isSelected ? 0.16 : 0.1} />
                  <text
                    y={-13}
                    textAnchor="middle"
                    className="pointer-events-none fill-[#555] text-[10px] font-medium"
                  >
                    {signal.country === 'Global' ? '全球' : signal.country}
                  </text>
                </g>
              </Marker>
            )
          })}
        </ZoomableGroup>
      </ComposableMap>
    </div>
  )
}
