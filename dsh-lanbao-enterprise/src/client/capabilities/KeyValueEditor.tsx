/** 键值对编辑器：用于连接器的请求头与环境变量。 */
import {
  Button,
  IconPlusOutlineRegular,
  IconTrashOutlineRegular,
  Input,
} from '@deepseek-ai/dsh-client-ui-primitives'

export interface KeyValueRow {
  key: string
  value: string
}

export function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder,
  valuePlaceholder,
  addLabel,
  disabled,
}: {
  rows: KeyValueRow[]
  onChange: (rows: KeyValueRow[]) => void
  keyPlaceholder: string
  valuePlaceholder: string
  addLabel: string
  disabled?: boolean
}) {
  function update(index: number, patch: Partial<KeyValueRow>): void {
    onChange(rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row))
  }
  return (
    <div className="lb-cap-kv">
      {rows.map((row, index) => (
        <div className="lb-cap-kv-row" key={index}>
          <Input
            className="lb-cap-input"
            value={row.key}
            disabled={disabled}
            placeholder={keyPlaceholder}
            aria-label={`${keyPlaceholder} ${index + 1}`}
            onChange={(event) => { update(index, { key: event.target.value }) }}
          />
          <Input
            className="lb-cap-input"
            value={row.value}
            disabled={disabled}
            placeholder={valuePlaceholder}
            aria-label={`${valuePlaceholder} ${index + 1}`}
            onChange={(event) => { update(index, { value: event.target.value }) }}
          />
          <Button
            variant="ghost"
            size="sm"
            className="lb-cap-icon-btn lb-cap-danger"
            icon={<IconTrashOutlineRegular size={14} />}
            aria-label={`删除${keyPlaceholder} ${index + 1}`}
            disabled={disabled}
            onClick={() => { onChange(rows.filter((_, rowIndex) => rowIndex !== index)) }}
          />
        </div>
      ))}
      <div>
        <Button
          variant="outline"
          size="sm"
          icon={<IconPlusOutlineRegular size={14} />}
          disabled={disabled}
          onClick={() => { onChange([...rows, { key: '', value: '' }]) }}
        >
          {addLabel}
        </Button>
      </div>
    </div>
  )
}