'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { Maximize2, X } from 'lucide-react'

export type MapPoint = {
  id: string
  name: string
  lat: number
  lng: number
  badge?: string
  address?: string
}

const MapCanvas = dynamic(() => import('@/components/leaflet-map-canvas'), {
  ssr: false,
  loading: () => <div className="map-loading" role="status">Đang tải bản đồ…</div>,
})

export function ExpandableMap({
  title,
  points,
  selectedId,
  currentLocation,
  route,
  focusSelected = false,
  onSelect,
}: {
  title: string
  points: MapPoint[]
  selectedId?: string
  currentLocation?: { lat: number; lng: number }
  route?: { lat: number; lng: number }[]
  focusSelected?: boolean
  onSelect?: (id: string) => void
}) {
  const [isOpen, setIsOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) dialog.showModal()
    if (!isOpen && dialog.open) dialog.close()
  }, [isOpen])

  return (
    <section className="interactive-map" aria-label={title}>
      <div className="interactive-map-canvas">
        <MapCanvas
          points={points}
          selectedId={selectedId}
          currentLocation={currentLocation}
          route={route}
          focusSelected={focusSelected}
          onSelect={onSelect}
        />
      </div>
      <button
        className="map-expand-button"
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`Mở rộng ${title}`}
      >
        <Maximize2 size={15} />
        <span>Mở rộng</span>
      </button>
      <dialog
        ref={dialogRef}
        className="map-dialog"
        aria-labelledby="expanded-map-title"
        onClose={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      >
        <div className="map-dialog-header">
          <h2 id="expanded-map-title">{title}</h2>
          <button
            type="button"
            className="map-dialog-close"
            onClick={() => dialogRef.current?.close()}
            aria-label="Đóng bản đồ"
          >
            <X size={19} />
          </button>
        </div>
        <div className="map-dialog-canvas">
          {isOpen && (
            <MapCanvas
              points={points}
              selectedId={selectedId}
              currentLocation={currentLocation}
              route={route}
              focusSelected={focusSelected}
              onSelect={onSelect}
            />
          )}
        </div>
      </dialog>
    </section>
  )
}
