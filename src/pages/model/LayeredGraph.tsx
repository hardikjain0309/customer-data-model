import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

export type GraphTone = 'default' | 'bad' | 'warn' | 'muted'
export type EdgeTone = 'default' | 'good' | 'warn' | 'low' | 'manual'

export interface GraphNode {
  id: string
  title: string
  subtitle?: string
  tone?: GraphTone
  /** Page that explains this node, offered when it is selected. */
  href?: string
}

export interface GraphColumn {
  title: string
  nodes: GraphNode[]
  /** `first` sits each node level with its topmost neighbour instead of their average. Suits parents of long blocks. */
  align?: 'mean' | 'first'
}

export interface GraphEdge {
  id: string
  source: string
  target: string
  label?: string
  tone?: EdgeTone
}

type EntityData = { title: string; subtitle?: string; tone: GraphTone; state: 'normal' | 'active' | 'dim' }
type HeaderData = { title: string; count: number }
type EntityNode = Node<EntityData, 'entity'>
type HeaderNode = Node<HeaderData, 'header'>

const NODE_WIDTH = 240
const COLUMN_GAP = 220
const ROW = 58
const HEADER_OFFSET = 80
const READABLE_ZOOM = 0.75

const EDGE_COLORS: Record<EdgeTone, string> = {
  default: '#8c959f',
  good: '#2da44e',
  warn: '#bf8700',
  low: '#e16f24',
  manual: '#57606a',
}

function EntityNodeView({ data }: NodeProps<EntityNode>) {
  return (
    <div className={`graph-node tone-${data.tone} state-${data.state}`} style={{ width: NODE_WIDTH }}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <div className="graph-node-title">{data.title}</div>
      {data.subtitle ? <div className="graph-node-sub">{data.subtitle}</div> : null}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  )
}

function HeaderNodeView({ data }: NodeProps<HeaderNode>) {
  return (
    <div className="graph-header" style={{ width: NODE_WIDTH }}>
      {data.title} <span className="segment-count">{data.count}</span>
    </div>
  )
}

const NODE_TYPES = { entity: EntityNodeView, header: HeaderNodeView }

/**
 * The largest column is laid out in the order given. Every other column, nearest first,
 * sits each node at the average height of its already-placed neighbours, then pushes
 * overlaps apart. Nodes with no neighbours go to the bottom.
 */
export function layout(columns: GraphColumn[], edges: GraphEdge[]): Map<string, number> {
  const neighbours = new Map<string, string[]>()
  for (const edge of edges) {
    neighbours.set(edge.source, [...(neighbours.get(edge.source) ?? []), edge.target])
    neighbours.set(edge.target, [...(neighbours.get(edge.target) ?? []), edge.source])
  }
  const y = new Map<string, number>()
  const spine = columns.reduce((best, column, index) => (column.nodes.length > columns[best].nodes.length ? index : best), 0)
  columns[spine].nodes.forEach((node, index) => y.set(node.id, index * ROW))

  const order = columns.map((_, index) => index).filter(index => index !== spine)
    .sort((a, b) => Math.abs(a - spine) - Math.abs(b - spine))
  for (const index of order) {
    const desired = columns[index].nodes.map((node, position) => {
      const placed = (neighbours.get(node.id) ?? []).map(id => y.get(id)).filter((value): value is number => value !== undefined)
      const anchor = columns[index].align === 'first'
        ? Math.min(...placed)
        : placed.reduce((sum, value) => sum + value, 0) / placed.length
      return { id: node.id, position, target: placed.length > 0 ? anchor : Number.POSITIVE_INFINITY }
    })
    desired.sort((a, b) => a.target - b.target || a.position - b.position)
    let floor = Number.NEGATIVE_INFINITY
    for (const item of desired) {
      const wanted = Number.isFinite(item.target) ? item.target : floor + ROW
      const placedAt = Math.max(wanted, floor + ROW)
      y.set(item.id, Number.isFinite(placedAt) ? placedAt : 0)
      floor = y.get(item.id) ?? 0
    }
  }
  return y
}

/** Everything upstream and downstream of a node, following edge direction both ways. */
function connected(start: string, edges: GraphEdge[]): { nodes: Set<string>; edges: Set<string> } {
  const nodes = new Set([start])
  const edgeIds = new Set<string>()
  for (const direction of ['down', 'up'] as const) {
    const queue = [start]
    const seen = new Set([start])
    while (queue.length > 0) {
      const current = queue.shift() as string
      for (const edge of edges) {
        const from = direction === 'down' ? edge.source : edge.target
        const to = direction === 'down' ? edge.target : edge.source
        if (from !== current) continue
        edgeIds.add(edge.id)
        nodes.add(to)
        if (!seen.has(to)) {
          seen.add(to)
          queue.push(to)
        }
      }
    }
  }
  return { nodes, edges: edgeIds }
}

export function LayeredGraph({ columns, edges }: { columns: GraphColumn[]; edges: GraphEdge[] }) {
  const [selected, setSelected] = useState<string | null>(null)

  const positions = useMemo(() => layout(columns, edges), [columns, edges])
  const byId = useMemo(() => new Map(columns.flatMap(column => column.nodes).map(node => [node.id, node])), [columns])
  const focus = useMemo(() => (selected && byId.has(selected) ? connected(selected, edges) : null), [selected, edges, byId])

  const flowNodes = useMemo(() => {
    const top = Math.min(0, ...positions.values())
    const nodes: (EntityNode | HeaderNode)[] = columns.map((column, index) => ({
      id: `header:${index}`,
      type: 'header',
      position: { x: index * (NODE_WIDTH + COLUMN_GAP), y: top - HEADER_OFFSET },
      data: { title: column.title, count: column.nodes.length },
      draggable: false,
      selectable: false,
    }))
    columns.forEach((column, index) => {
      for (const node of column.nodes) {
        nodes.push({
          id: node.id,
          type: 'entity',
          position: { x: index * (NODE_WIDTH + COLUMN_GAP), y: positions.get(node.id) ?? 0 },
          data: {
            title: node.title,
            subtitle: node.subtitle,
            tone: node.tone ?? 'default',
            state: !focus ? 'normal' : node.id === selected ? 'active' : focus.nodes.has(node.id) ? 'normal' : 'dim',
          },
        })
      }
    })
    return nodes
  }, [columns, positions, focus, selected])

  const flowEdges = useMemo<Edge[]>(() => edges.map(edge => {
    const tone = edge.tone ?? 'default'
    const lit = !focus || focus.edges.has(edge.id)
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.label,
      selectable: false,
      zIndex: lit && focus ? 1 : 0,
      style: {
        stroke: EDGE_COLORS[tone],
        strokeWidth: focus && lit ? 2 : 1.25,
        strokeDasharray: tone === 'manual' ? '5 4' : undefined,
        opacity: lit ? 1 : 0.12,
      },
      labelStyle: { fontSize: 11, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fill: '#1f2328', opacity: lit ? 1 : 0.15 },
      labelBgStyle: { fill: '#fff', fillOpacity: lit ? 0.92 : 0 },
      labelBgPadding: [4, 2] as [number, number],
      labelBgBorderRadius: 4,
    }
  }), [edges, focus])

  /** Fitting a long column shrinks every label to nothing, so tall graphs open at the top instead. */
  const startAtTop = useMemo(() => {
    const ys = [...positions.values()]
    const height = (ys.length > 0 ? Math.max(...ys) - Math.min(0, ...ys) : 0) + HEADER_OFFSET + ROW
    return height * READABLE_ZOOM > 1400
  }, [positions])
  const top = Math.min(0, ...positions.values())

  const selectedNode = selected ? byId.get(selected) : undefined

  return (
    <div className="graph-shell">
      <div className="graph-hint" role="status">
        {selectedNode ? (
          <>
            Showing everything connected to <strong>{selectedNode.title}</strong>.
            {selectedNode.href ? <> <Link to={selectedNode.href}>Open its page</Link>.</> : null}{' '}
            <button type="button" className="link-button" onClick={() => setSelected(null)}>Clear</button>
          </>
        ) : 'Click a node to trace what it feeds and what feeds it. Scroll or drag to move, pinch or use the controls to zoom.'}
      </div>
      <div className="graph-canvas">
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={NODE_TYPES}
          nodesConnectable={false}
          nodesDraggable={false}
          onNodeClick={(_, node) => {
            if (node.type === 'entity') setSelected(current => (current === node.id ? null : node.id))
          }}
          onPaneClick={() => setSelected(null)}
          fitView={!startAtTop}
          fitViewOptions={{ padding: 0.08 }}
          defaultViewport={{ x: 24, y: 24 - (top - HEADER_OFFSET) * READABLE_ZOOM, zoom: READABLE_ZOOM }}
          panOnScroll
          minZoom={0.05}
          maxZoom={2}
        >
          <Background gap={24} color="#e4e8ec" />
          <Controls showInteractive={false} />
          <MiniMap pannable zoomable nodeColor={node => (node.type === 'header' ? 'transparent' : '#c9d1d9')} />
        </ReactFlow>
      </div>
    </div>
  )
}
