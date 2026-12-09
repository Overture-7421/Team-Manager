/** Drag-and-drop payload for moving people around the schedule grid. */
export const PERSON_MIME = 'application/x-overture-person'

export interface DragPayload {
  personId: string
  /** Set when dragging out of a cell (move/swap), absent when dragging from the roster panel (copy). */
  from?: { rowId: string; colId: string }
}

export function setDragPayload(e: React.DragEvent, payload: DragPayload) {
  e.dataTransfer.setData(PERSON_MIME, JSON.stringify(payload))
  e.dataTransfer.effectAllowed = payload.from ? 'move' : 'copy'
}

export function getDragPayload(e: React.DragEvent): DragPayload | null {
  const raw = e.dataTransfer.getData(PERSON_MIME)
  if (!raw) return null
  try {
    return JSON.parse(raw) as DragPayload
  } catch {
    return null
  }
}

export function hasPersonPayload(e: React.DragEvent) {
  return Array.from(e.dataTransfer.types).includes(PERSON_MIME)
}
