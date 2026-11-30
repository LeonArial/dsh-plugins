import type { CatalogItem, CatalogSystem } from './catalog.ts'
import { itemTag, kindLabel } from './catalog.ts'

type ProcessCardProps = {
  item: CatalogItem
  system: CatalogSystem
  onOpen: (item: CatalogItem) => void
  onCopy: (item: CatalogItem) => void
}

export function ProcessCard({ item, system, onOpen, onCopy }: ProcessCardProps) {
  const tag = itemTag(item)

  return (
    <article
      className="lbw-card"
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpen(item)
        }
      }}
    >
      <div className="lbw-card-head">
        <span className="lbw-system-chip" style={{ borderColor: system.color, color: system.color }}>
          {system.label}
        </span>
        <span className="lbw-kind">{kindLabel(item.kind)}</span>
      </div>
      <h3 className="lbw-card-title" title={item.name}>{item.name}</h3>
      <div className="lbw-card-path" title={item.categoryPath}>{item.categoryPath}</div>
      {item.description && <p className="lbw-card-desc">{item.description}</p>}
      <div className="lbw-card-foot">
        {tag && <span className="lbw-card-tag" title={tag}>{tag}</span>}
        <div className="lbw-card-actions">
          <button
            type="button"
            className="lbw-btn lbw-btn-small"
            onClick={event => {
              event.stopPropagation()
              onCopy(item)
            }}
          >
            复制
          </button>
          <button
            type="button"
            className="lbw-btn lbw-btn-small lbw-btn-primary"
            onClick={event => {
              event.stopPropagation()
              onOpen(item)
            }}
          >
            发起
          </button>
        </div>
      </div>
    </article>
  )
}