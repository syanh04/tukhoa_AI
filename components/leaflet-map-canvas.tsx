'use client'

import { divIcon } from 'leaflet'
import { useEffect, useRef } from 'react'
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import type { MapPoint } from './interactive-map'

type Props = {
  points: MapPoint[]
  selectedId?: string
  currentLocation?: { lat: number; lng: number }
  route?: { lat: number; lng: number }[]
  focusSelected?: boolean
  onSelect?: (id: string) => void
}

function InvalidateMapSize() {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    const observer = new ResizeObserver(() =>
      map.invalidateSize({ pan: false, debounceMoveend: true })
    )
    observer.observe(container)
    const frame = requestAnimationFrame(() => map.invalidateSize({ pan: false }))
    const timer = window.setTimeout(() => map.invalidateSize({ pan: false }), 180)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [map])

  return null
}

function SyncViewport({
  points,
  selectedId,
  route,
  focusSelected,
}: Pick<Props, 'points' | 'selectedId' | 'route' | 'focusSelected'>) {
  const map = useMap()
  const prevPointsSignature = useRef('')
  const prevSelectedId = useRef<string | undefined>(undefined)

  const pointsSignature = points.map((p) => `${p.id}:${p.lat},${p.lng}`).join('|')
  const routeSignature = route ? route.map((r) => `${r.lat},${r.lng}`).join('|') : ''

  useEffect(() => {
    if (points.length === 0) return
    const validPoints = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
    if (validPoints.length === 0) return

    const size = map.getSize()
    const canAnimate = size.x > 0 && size.y > 0

    // Nếu là màn hình theo dõi lộ trình (có route) -> luôn căn vừa toàn bộ tuyến đường thực tế
    if (route && route.length > 1) {
      const bounds = route
        .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng))
        .map((r) => [r.lat, r.lng] as [number, number])
      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15, animate: canAnimate })
      }
      prevPointsSignature.current = pointsSignature
      return
    }

    const selected = validPoints.find((p) => p.id === selectedId)
    const pointsChanged = prevPointsSignature.current !== pointsSignature
    const selectedChanged = prevSelectedId.current !== selectedId

    // Khi người dùng bấm chọn 1 trạm tủ cụ thể (hoặc bật focusSelected) -> bay mượt vào đúng trạm tủ đó!
    if (selected && (focusSelected || (selectedChanged && !pointsChanged))) {
      if (canAnimate) {
        map.flyTo([selected.lat, selected.lng], 15, { duration: 0.45 })
      } else {
        map.setView([selected.lat, selected.lng], 15, { animate: false })
      }
    } else if (validPoints.length === 1) {
      if (canAnimate) {
        map.flyTo([validPoints[0].lat, validPoints[0].lng], 15, { duration: 0.45 })
      } else {
        map.setView([validPoints[0].lat, validPoints[0].lng], 15, { animate: false })
      }
    } else if (pointsChanged) {
      // Khi đổi Tỉnh/Thành -> nhảy bản đồ bao quát toàn bộ các tủ trong thành phố đó
      const bounds = validPoints.map((p) => [p.lat, p.lng] as [number, number])
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15, animate: canAnimate })
    }

    prevPointsSignature.current = pointsSignature
    prevSelectedId.current = selectedId
  }, [map, points, pointsSignature, routeSignature, route, selectedId, focusSelected])

  return null
}

const lockerIcon = (selected: boolean) =>
  divIcon({
    className: 'leaflet-locker-marker-wrap',
    html: `<span class="leaflet-locker-marker${selected ? ' is-selected' : ''}"><span></span></span>`,
    iconSize: [30, 38],
    iconAnchor: [15, 34],
  })

const vehicleIcon = divIcon({
  className: 'leaflet-vehicle-marker-wrap',
  html: '<span class="leaflet-vehicle-marker" aria-hidden="true">●</span>',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
})

export default function LeafletMapCanvas({
  points,
  selectedId,
  currentLocation,
  route,
  focusSelected = false,
  onSelect,
}: Props) {
  const activePoint = points.find((p) => p.id === selectedId) ?? points[0]
  const center: [number, number] = activePoint
    ? [activePoint.lat, activePoint.lng]
    : [10.7744, 106.7035]

  return (
    <MapContainer
      center={center}
      zoom={14}
      scrollWheelZoom
      className="leaflet-map-canvas"
      aria-label="Bản đồ tủ và vị trí giao hàng"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
        url="https://tile.openstreetmap.de/{z}/{x}/{y}.png"
      />
      <InvalidateMapSize />
      <SyncViewport
        points={points}
        selectedId={selectedId}
        route={route}
        focusSelected={focusSelected}
      />
      {route && (
        <Polyline
          positions={route.map((point) => [point.lat, point.lng] as [number, number])}
          pathOptions={{ color: '#534AB7', weight: 4, opacity: 0.85, dashArray: '8 8' }}
        />
      )}
      {points.map((point) => {
        const isSelected = point.id === selectedId
        return (
          <Marker
            key={`${point.id}:${isSelected ? 'sel' : 'norm'}`}
            position={[point.lat, point.lng]}
            icon={lockerIcon(isSelected)}
            eventHandlers={onSelect ? { click: () => onSelect(point.id) } : undefined}
          >
            <Tooltip
              direction="top"
              offset={[0, -28]}
              permanent={isSelected && Boolean(point.badge)}
            >
              <div className="map-pin-tooltip">
                <div>{point.name}</div>
                {point.badge && <small>Trống: {point.badge}</small>}
              </div>
            </Tooltip>
          </Marker>
        )
      })}
      {currentLocation && (
        <Marker position={[currentLocation.lat, currentLocation.lng]} icon={vehicleIcon}>
          <Tooltip direction="top">Vị trí kiện hàng hiện tại</Tooltip>
        </Marker>
      )}
    </MapContainer>
  )
}
