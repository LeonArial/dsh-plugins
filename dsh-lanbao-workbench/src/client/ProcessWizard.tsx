import { useEffect, useMemo, useState } from 'react'
import {
  catalogSystems,
  categoriesOf,
  countItemsInCategory,
  filterItems,
  getSystem,
  kindLabel,
} from './catalog.ts'
import type { CatalogItem } from './catalog.ts'

type ProcessWizardProps = {
  open: boolean
  onClose: () => void
  onOpenItem: (item: CatalogItem) => void
}

type Step = 1 | 2 | 3 | 4

const STEP_TITLES = ['选择系统', '选择分类', '选择流程', '确认办理']

export function ProcessWizard({ open, onClose, onOpenItem }: ProcessWizardProps) {
  const [step, setStep] = useState<Step>(1)
  const [systemId, setSystemId] = useState('oa-desktop')
  const [categoryId, setCategoryId] = useState('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<CatalogItem | null>(null)

  useEffect(() => {
    if (!open) return
    setStep(1)
    setSystemId('oa-desktop')
    setCategoryId('all')
    setQuery('')
    setSelected(null)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const systems = catalogSystems()
  const system = getSystem(systemId) ?? systems[0]
  const categories = useMemo(() => categoriesOf(systemId), [systemId])
  const results = useMemo(
    () => (step === 3 ? filterItems(systemId, categoryId, query).slice(0, 60) : []),
    [step, systemId, categoryId, query],
  )
  const allCount = useMemo(
    () => filterItems(systemId, 'all', '').length,
    [systemId],
  )

  if (!open) return null

  function chooseSystem(id: string): void {
    setSystemId(id)
    setCategoryId('all')
    setQuery('')
    setStep(2)
  }

  function chooseCategory(id: string): void {
    setCategoryId(id)
    setQuery('')
    setStep(3)
  }

  function chooseItem(item: CatalogItem): void {
    setSelected(item)
    setStep(4)
  }

  function confirm(): void {
    if (!selected) return
    onOpenItem(selected)
    onClose()
  }

  return (
    <div className="lbw-modal-backdrop" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="lbw-modal" role="dialog" aria-modal="true" aria-label="发起流程">
        <header className="lbw-modal-head">
          <div>
            <h2>发起流程</h2>
            <div className="lbw-wizard-steps" aria-label="步骤">
              {STEP_TITLES.map((title, index) => {
                const value = (index + 1) as Step
                return (
                  <span key={title} className={`lbw-wizard-step${step === value ? ' is-current' : ''}${step > value ? ' is-done' : ''}`}>
                    {index + 1}. {title}
                  </span>
                )
              })}
            </div>
          </div>
          <button type="button" className="lbw-btn lbw-btn-ghost" onClick={onClose}>关闭</button>
        </header>

        <div className="lbw-modal-body">
          {step === 1 && (
            <div className="lbw-wizard-systems">
              {systems.map(item => (
                <button key={item.id} type="button" className="lbw-wizard-system" onClick={() => chooseSystem(item.id)}>
                  <span className="lbw-wizard-system-dot" style={{ background: item.color }} aria-hidden="true" />
                  <span className="lbw-wizard-system-name">{item.label}</span>
                  <span className="lbw-wizard-system-count">{filterItems(item.id, 'all', '').length} 个流程</span>
                  <span className="lbw-wizard-system-desc">
                    {item.id === 'oa-desktop' && 'OA 桌面端审批模板'}
                    {item.id === 'oa-mobile' && '移动端快捷流程'}
                    {item.id === 'dosm' && '工单服务与服务目录'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="lbw-wizard-subtitle">{system.label} · 先选一个分类</div>
              <div className="lbw-wizard-categories">
                <button type="button" className="lbw-wizard-category" onClick={() => chooseCategory('all')}>
                  <span>全部分类</span>
                  <span>{allCount}</span>
                </button>
                {categories.map(category => {
                  const count = countItemsInCategory(systemId, category.id)
                  return (
                    <button key={category.id} type="button" className="lbw-wizard-category" title={category.path} onClick={() => chooseCategory(category.id)}>
                      <span>{category.name}</span>
                      <span>{count}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <div className="lbw-wizard-toolbar">
                <div className="lbw-wizard-subtitle">
                  {system.label} · {categoryId === 'all' ? '全部分类' : (categories.find(category => category.id === categoryId)?.name ?? '分类')}
                </div>
                <input
                  className="lbw-search"
                  autoFocus
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="搜索流程名称、描述或 ID"
                  aria-label="搜索流程"
                />
              </div>
              {results.length === 0 ? (
                <div className="lbw-empty">
                  <div className="lbw-empty-title">没有匹配的流程</div>
                  <div>换个关键词，或返回上一步换分类。</div>
                </div>
              ) : (
                <ul className="lbw-wizard-list">
                  {results.map(item => (
                    <li key={item.id}>
                      <button type="button" className="lbw-wizard-item" onClick={() => chooseItem(item)}>
                        <span className="lbw-wizard-item-main">
                          <span className="lbw-wizard-item-name">{item.name}</span>
                          <span className="lbw-wizard-item-path">{item.categoryPath}</span>
                          {item.description && <span className="lbw-wizard-item-desc">{item.description}</span>}
                        </span>
                        <span className="lbw-wizard-item-kind">{kindLabel(item.kind)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {step === 4 && selected && (
            <div className="lbw-wizard-confirm">
              <div className="lbw-wizard-confirm-title">{selected.name}</div>
              <dl>
                <div><dt>所属系统</dt><dd>{system.label}</dd></div>
                <div><dt>分类</dt><dd>{selected.categoryPath}</dd></div>
                <div><dt>类型</dt><dd>{kindLabel(selected.kind)}</dd></div>
                {selected.description && <div><dt>说明</dt><dd>{selected.description}</dd></div>}
                {selected.tags?.templateId && <div><dt>模板 ID</dt><dd><code>{selected.tags.templateId}</code></dd></div>}
                {selected.tags?.processId && <div><dt>流程 ID</dt><dd><code>{selected.tags.processId}</code></dd></div>}
              </dl>
              <p className="lbw-wizard-note">点击「打开办理」后会调用系统默认浏览器打开官方表单；登录态由浏览器或 OA 助手扩展提供。</p>
            </div>
          )}
        </div>

        <footer className="lbw-modal-foot">
          <div>
            {step > 1 && (
              <button type="button" className="lbw-btn lbw-btn-ghost" onClick={() => setStep((step - 1) as Step)}>
                上一步
              </button>
            )}
          </div>
          <div className="lbw-actions">
            <button type="button" className="lbw-btn lbw-btn-ghost" onClick={onClose}>取消</button>
            {step === 4 && (
              <button type="button" className="lbw-btn lbw-btn-primary" onClick={confirm}>打开办理</button>
            )}
          </div>
        </footer>
      </section>
    </div>
  )
}