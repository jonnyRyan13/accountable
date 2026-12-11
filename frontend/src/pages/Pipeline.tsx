// The pipeline board (PIPE-1 to PIPE-10), laid out as docs/mockups/final-pipeline.html.
// Four open columns and a fifth holding the Won and Lost boxes. Dragging is dnd-kit's.

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { moveDeal, undoMove, usePipeline } from '../api/hooks'
import type { Deal, PipelineData, Undo } from '../api/types'
import { BigMoney, Money } from '../components/Money'
import { QueryState } from '../components/States'
import { useToast } from '../components/useToast'
import { columnOf, emptyBoard, figures, openFigures, placeCard, settleCard, type Board } from '../lib/board'
import { formatDate, todayIso } from '../lib/dates'
import { formatMoney } from '../lib/money'
import { CLOSED_STAGES, isOpenStage, OPEN_STAGES, STAGE_COLOR, STAGES, type Stage } from '../lib/stages'
import { DealForm } from './DealForm'

const UNDO_MS = 8000

/** A dropped card settles into place in 150 ms, the app's one speed, or at once under reduced motion. */
const settle = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ? null
  : { duration: 150, easing: 'ease' }

function toBoard(data: PipelineData): Board {
  const board = emptyBoard()
  for (const column of [...data.columns, ...data.closed]) board[column.stage] = column.deals
  return board
}

/** A column's droppable id, kept apart from the cards' ids, which are deal ids. */
const columnId = (stage: Stage) => `stage:${stage}`
/** The foot of an open column, under its last card: a card dropped there goes last. */
const footId = (stage: Stage) => `foot:${stage}`
const isFoot = (id: UniqueIdentifier) => typeof id === 'string' && id.startsWith('foot:')

/** Under the pointer first, so the Won and Lost boxes are separate targets; else the nearest (for the keyboard). */
const collisions: CollisionDetection = (args) => {
  const under = pointerWithin(args)
  return under.length > 0 ? under : closestCorners(args)
}

export function Pipeline() {
  const query = usePipeline()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [board, setBoardState] = useState<Board | null>(null)
  const boardRef = useRef<Board | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  // The board as it was when the card in the air was picked up; null when none is.
  const [boardAtPickUp, setBoardAtPickUp] = useState<Board | null>(null)
  const [overStage, setOverStage] = useState<Stage | null>(null)
  const [adding, setAdding] = useState<Stage | null>(null)
  /** Where the dragged card started, and the board as it was, to put it back. */
  const origin = useRef<{ stage: Stage; index: number; snapshot: Board } | null>(null)
  /** Moves being saved. The board isn't replaced by the server's copy while any is. */
  const saving = useRef(0)
  const justDragged = useRef(false)

  const setBoard = useCallback((next: Board) => {
    boardRef.current = next
    setBoardState(next)
  }, [])

  useEffect(() => {
    if (query.data && saving.current === 0 && activeId === null) setBoard(toBoard(query.data))
  }, [query.data, activeId, setBoard])

  const sensors = useSensors(
    // A small distance before a drag starts, so a click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // PIPE-8: Space picks a card up, the arrows move it, Space drops it, Escape puts it back.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  if (!board || !query.data) {
    return (
      <>
        <div className="page-head">
          <h1>Pipeline</h1>
        </div>
        <QueryState query={query} />
      </>
    )
  }

  function stageOf(id: UniqueIdentifier): Stage | undefined {
    if (typeof id === 'string' && id.startsWith('stage:')) return id.slice(6) as Stage
    if (isFoot(id)) return String(id).slice(5) as Stage
    return columnOf(boardRef.current!, Number(id))
  }

  function onDragStart({ active }: DragStartEvent) {
    const id = Number(active.id)
    const current = boardRef.current!
    const stage = columnOf(current, id)
    if (!stage) return
    origin.current = { stage, index: current[stage].findIndex((deal) => deal.id === id), snapshot: current }
    justDragged.current = true
    setActiveId(id)
    setBoardAtPickUp(current)
  }

  /** While a card is over another column, it moves there, so the gap shows where it will land. */
  function onDragOver({ active, over }: DragOverEvent) {
    const to = over ? stageOf(over.id) : undefined
    setOverStage(to ?? null)
    if (!over || !to) return
    const id = Number(active.id)
    const current = boardRef.current!
    const from = columnOf(current, id)
    if (!from) return
    if (from === to) {
      // Within its own column the cards make room by themselves; only the foot needs a hand.
      if (isFoot(over.id) && current[to].at(-1)?.id !== id) setBoard(placeCard(current, id, to, current[to].length))
      return
    }

    let index = 0
    if (isOpenStage(to)) {
      const overIndex = current[to].findIndex((deal) => deal.id === over.id)
      if (overIndex < 0) {
        index = current[to].length // over the column itself: the bottom
      } else {
        const dragged = active.rect.current.translated
        const below = dragged ? dragged.top > over.rect.top + over.rect.height / 2 : false
        index = overIndex + (below ? 1 : 0)
      }
    }
    setBoard(placeCard(current, id, to, index))
  }

  function endDrag() {
    setActiveId(null)
    setBoardAtPickUp(null)
    setOverStage(null)
    // The click that ends a mouse drag shouldn't open the deal.
    setTimeout(() => (justDragged.current = false), 0)
  }

  function onDragCancel() {
    if (origin.current) setBoard(origin.current.snapshot)
    endDrag()
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const from = origin.current
    endDrag()
    if (!from) return
    if (!over) {
      setBoard(from.snapshot)
      return
    }
    const id = Number(active.id)
    let current = boardRef.current!
    const stage = columnOf(current, id)
    if (!stage) return

    if (!isOpenStage(stage)) {
      // A card dropped in the Won or Lost box goes to its top.
      if (stage !== from.stage) current = placeCard(current, id, stage, 0)
    } else if (over.id !== active.id && stageOf(over.id) === stage) {
      const oldIndex = current[stage].findIndex((deal) => deal.id === id)
      const newIndex = current[stage].findIndex((deal) => deal.id === over.id)
      if (newIndex >= 0 && newIndex !== oldIndex) {
        current = { ...current, [stage]: arrayMove(current[stage], oldIndex, newIndex) }
      }
    }
    const index = current[stage].findIndex((deal) => deal.id === id)
    if (stage === from.stage && index === from.index) {
      setBoard(current)
      return
    }
    const deal = from.snapshot[from.stage][from.index]
    // The card takes on its new stage now, so every figure changes the moment it is dropped.
    setBoard(settleCard(current, id, todayIso()))
    void save(deal, stage, index, from)
  }

  async function finishSaving() {
    saving.current -= 1
    if (saving.current === 0) await queryClient.invalidateQueries()
  }

  async function save(deal: Deal, stage: Stage, index: number, from: { stage: Stage; snapshot: Board }) {
    saving.current += 1
    try {
      const result = await moveDeal(deal.id, stage, isOpenStage(stage) ? index : 0)
      if (stage !== from.stage) {
        // PIPE-9: a move to another column can be undone for eight seconds.
        toast({
          message: `${deal.name} moved to ${stage}`,
          actionLabel: 'Undo',
          duration: UNDO_MS,
          onAction: () => void undo(deal, result.undo),
        })
      }
    } catch {
      // PIPE-10: the card goes back and a message says so.
      setBoard(from.snapshot)
      toast({ message: `The move wasn't saved. ${deal.name} is back where it was.`, tone: 'error', duration: UNDO_MS })
    } finally {
      await finishSaving()
    }
  }

  async function undo(deal: Deal, undoData: Undo) {
    saving.current += 1
    try {
      await undoMove(deal.id, undoData)
      // Show it back in its place at once; the refetch that follows confirms it.
      const current = boardRef.current!
      if (columnOf(current, deal.id)) {
        const back = placeCard(current, deal.id, undoData.stage, undoData.index)
        setBoard({ ...back, [undoData.stage]: back[undoData.stage].map((d) => (d.id === deal.id ? deal : d)) })
      }
    } catch {
      toast({ message: `The move couldn't be undone.`, tone: 'error' })
    } finally {
      await finishSaving()
    }
  }

  // What a screen reader hears during a keyboard move, in the deal's and the stage's own names.
  const nameOf = (id: UniqueIdentifier) =>
    STAGES.flatMap((stage) => boardRef.current?.[stage] ?? []).find((deal) => deal.id === Number(id))?.name ??
    'The deal'
  const placeOf = (id: UniqueIdentifier | undefined) => (id === undefined ? undefined : stageOf(id))
  const accessibility = {
    screenReaderInstructions: {
      draggable:
        'Press Space to pick this deal up. Use the arrow keys to move it, Space to drop it, Escape to put it back. Press Enter to open it.',
    },
    announcements: {
      onDragStart: ({ active }: DragStartEvent) => `Picked up ${nameOf(active.id)}.`,
      onDragOver: ({ active, over }: DragOverEvent) =>
        placeOf(over?.id) ? `${nameOf(active.id)} is over ${placeOf(over?.id)}.` : undefined,
      onDragEnd: ({ active, over }: DragEndEvent) =>
        placeOf(over?.id)
          ? `${nameOf(active.id)} was dropped in ${placeOf(over?.id)}.`
          : `${nameOf(active.id)} was put back.`,
      onDragCancel: ({ active }: { active: { id: UniqueIdentifier } }) => `${nameOf(active.id)} was put back.`,
    },
  }

  // While a card is in the air the figures stay as they were: they change when it is dropped.
  const counted = boardAtPickUp ?? board
  const open = openFigures(counted)
  const active = activeId === null ? null : STAGES.flatMap((stage) => board[stage]).find((deal) => deal.id === activeId)
  const older = Object.fromEntries(query.data.closed.map((box) => [box.stage, box.older_count]))

  return (
    <>
      <div className="page-head">
        <h1>Pipeline</h1>
        <button type="button" className="btn primary" onClick={() => setAdding('New')}>
          Add deal
        </button>
      </div>

      <section className="panel summary" aria-label="Open pipeline">
        <div className="summary-figs">
          <div>
            <div className="kpi-label">Open value</div>
            <div className="kpi-value" data-testid="open-value">
              <BigMoney value={open.value} />
            </div>
          </div>
          <div>
            <div className="kpi-label">Expected revenue</div>
            <div className="kpi-value" data-testid="open-expected">
              <BigMoney value={open.expected} />
            </div>
          </div>
          <div>
            <div className="kpi-label">Open deals</div>
            <div className="kpi-value" data-testid="open-count">
              {open.count}
            </div>
          </div>
        </div>
        <div
          className="split"
          role="img"
          aria-label={`Open value by stage: ${OPEN_STAGES.map((stage) => `${stage} ${formatMoney(figures(counted[stage]).value)}`).join(', ')}`}
        >
          {OPEN_STAGES.map((stage) => {
            const value = figures(counted[stage]).value
            return value > 0 ? <span key={stage} style={{ background: STAGE_COLOR[stage], flex: value }} /> : null
          })}
        </div>
        <div className="split-legend">
          {OPEN_STAGES.map((stage) => (
            <span key={stage}>
              <i style={{ background: STAGE_COLOR[stage] }} aria-hidden="true" />
              {stage}
              <b>
                <Money value={figures(counted[stage]).value} />
              </b>
            </span>
          ))}
        </div>
      </section>

      <DndContext
        sensors={sensors}
        collisionDetection={collisions}
        accessibility={accessibility}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        <div className="board">
          {OPEN_STAGES.map((stage) => (
            <OpenColumn
              key={stage}
              stage={stage}
              deals={board[stage]}
              counted={counted[stage]}
              over={overStage === stage && activeId !== null}
              justDragged={justDragged}
              onAdd={() => setAdding(stage)}
            />
          ))}
          <section className="col closed" aria-label="Won and Lost">
            {CLOSED_STAGES.map((stage) => (
              <ClosedBox
                key={stage}
                stage={stage}
                deals={board[stage]}
                counted={counted[stage]}
                older={older[stage] ?? 0}
                over={overStage === stage && activeId !== null}
                justDragged={justDragged}
                onAdd={() => setAdding(stage)}
              />
            ))}
          </section>
        </div>
        <DragOverlay dropAnimation={settle}>
          {active ? (
            <div className="drag-ghost">
              {active.is_open ? <CardFace deal={active} /> : <ClosedFace deal={active} />}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {adding && <DealForm preset={{ stage: adding }} onClose={() => setAdding(null)} />}
    </>
  )
}

type ColumnProps = {
  stage: Stage
  deals: Deal[]
  /** The deals its figures are worked out from: the same, except while a card is being dragged. */
  counted: Deal[]
  /** A dragged card is over this column. */
  over: boolean
  justDragged: { current: boolean }
  onAdd: () => void
}

function OpenColumn({ stage, deals, counted, over, justDragged, onAdd }: ColumnProps) {
  const { setNodeRef } = useDroppable({ id: columnId(stage) })
  const foot = useDroppable({ id: footId(stage) })
  const totals = figures(counted)
  return (
    <section className={`col${over ? ' over' : ''}`} aria-label={stage} data-stage={stage}>
      <div className="col-head">
        <div className="col-title">
          <span className="dot" style={{ background: STAGE_COLOR[stage] }} aria-hidden="true" />
          <h2>{stage}</h2>
          <span className="col-count">
            {totals.count} {totals.count === 1 ? 'deal' : 'deals'}
          </span>
        </div>
        <div className="col-value">
          <Money value={totals.value} />
        </div>
        <div className="col-exp">
          <Money value={totals.expected} /> expected
        </div>
      </div>
      <div className="col-cards" ref={setNodeRef}>
        <SortableContext items={deals.map((deal) => deal.id)} strategy={verticalListSortingStrategy}>
          {deals.map((deal) => (
            <SortableCard key={deal.id} deal={deal} justDragged={justDragged} />
          ))}
        </SortableContext>
        <div ref={foot.setNodeRef}>
          <button type="button" className="add" aria-label={`Add deal to ${stage}`} onClick={onAdd}>
            Add deal
          </button>
        </div>
      </div>
    </section>
  )
}

function ClosedBox({ stage, deals, counted, older, over, justDragged, onAdd }: ColumnProps & { older: number }) {
  const { setNodeRef } = useDroppable({ id: columnId(stage) })
  const totals = figures(counted)
  return (
    <div
      className={`closed-box${over ? ' over' : ''}`}
      ref={setNodeRef}
      role="group"
      aria-label={stage}
      data-stage={stage}
    >
      <div className="col-title">
        <span className="dot" style={{ background: STAGE_COLOR[stage] }} aria-hidden="true" />
        <h2>{stage}</h2>
        <span className="col-count">{totals.count} in 30 days</span>
      </div>
      <div className="col-value">
        <Money value={totals.value} />
      </div>
      <div className="closed-rows">
        <SortableContext items={deals.map((deal) => deal.id)} strategy={verticalListSortingStrategy}>
          {deals.map((deal) => (
            <SortableCard key={deal.id} deal={deal} justDragged={justDragged} />
          ))}
        </SortableContext>
      </div>
      {older > 0 && (
        <Link className="older" to={`/deals?filter=${stage}`}>
          {older} older {older === 1 ? 'deal' : 'deals'}
        </Link>
      )}
      <button type="button" className="add" aria-label={`Add deal to ${stage}`} onClick={onAdd}>
        Add deal
      </button>
    </div>
  )
}

/** A card or a closed row that can be dragged, and that opens its deal when clicked. */
function SortableCard({ deal, justDragged }: { deal: Deal; justDragged: { current: boolean } }) {
  const navigate = useNavigate()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id })
  const openDeal = () => navigate(`/deals/${deal.id}`)

  function onKeyDown(event: KeyboardEvent) {
    listeners?.onKeyDown?.(event)
    if (event.key === 'Enter' && !event.defaultPrevented) openDeal()
  }

  return (
    <div
      ref={setNodeRef}
      className={`${deal.is_open ? 'card' : 'closed-row'}${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal-id={deal.id}
      {...attributes}
      {...listeners}
      onKeyDown={onKeyDown}
      onClick={() => {
        if (!justDragged.current) openDeal()
      }}
    >
      {deal.is_open ? <CardFace deal={deal} /> : <ClosedFace deal={deal} />}
    </div>
  )
}

/** PIPE-4: name, organization, value and close date, and the probability as a thin bar in the stage's color. */
function CardFace({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="card-name">{deal.name}</div>
      <div className="card-org">{deal.organization_name}</div>
      <div className="card-row">
        <span className="val">
          <Money value={deal.value} />
        </span>
        <span className={`when${deal.is_late ? ' late' : ''}`}>{formatDate(deal.close_date)}</span>
      </div>
      <div className="meter">
        <div className="meter-track">
          <div className="meter-fill" style={{ width: `${deal.probability}%`, background: STAGE_COLOR[deal.stage] }} />
        </div>
        <span>{deal.probability}%</span>
        {deal.is_late && <span className="tag late">Late</span>}
      </div>
    </>
  )
}

/** A Won or Lost deal is a compact row: name, value and "Closed" with the date. */
function ClosedFace({ deal }: { deal: Deal }) {
  return (
    <>
      <span className="card-name">{deal.name}</span>
      <span className="val">
        <Money value={deal.value} />
      </span>
      <span className="when">Closed {formatDate(deal.close_date)}</span>
    </>
  )
}
