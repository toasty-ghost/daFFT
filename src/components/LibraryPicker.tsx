import { TraceBookLink } from '@/components/TraceBookLink'
import { useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import type { ChannelId } from '@/types/measurement'
import type { LibraryEntry } from '@/types/library'

interface LibraryPickerProps {
  channel: ChannelId
  entries: LibraryEntry[]
  selectedId?: string
  loading: boolean
  disabled?: boolean
  onChoose: (entry: LibraryEntry) => void
}

function entryLabel(entry: LibraryEntry) {
  return `${entry.brand} ${entry.modelName}${entry.processingPreset ? ` · ${entry.processingPreset}` : ''}`
}

export function LibraryPicker({ channel, entries, selectedId, loading, disabled, onChoose }: LibraryPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const selected = entries.find((entry) => entry.id === selectedId)
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    if (!needle) return entries
    return entries.filter((entry) =>
      `${entry.brand} ${entry.modelName} ${entry.processingPreset} ${entry.category} ${entry.contributor}`
        .toLocaleLowerCase()
        .includes(needle),
    )
  }, [entries, query])

  const choose = (entry: LibraryEntry) => {
    onChoose(entry)
    setQuery('')
    setOpen(false)
    inputRef.current?.blur()
  }

  return (
    <div
      className="library-picker"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <div className="library-label" id={`library-label-${channel}`}>
        <TraceBookLink /> <label htmlFor={`library-search-${channel}`}>library</label>
      </div>
      <div className="library-search-wrap">
        <Search size={15} aria-hidden="true" />
        <input
          ref={inputRef}
          id={`library-search-${channel}`}
          role="combobox"
          aria-labelledby={`library-label-${channel}`}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `${listId}-${filtered[active].id}` : undefined}
          autoComplete="off"
          disabled={disabled || loading}
          value={open ? query : selected ? entryLabel(selected) : ''}
          placeholder={loading ? 'Loading local library…' : `Search ${entries.length || ''} loudspeakers…`}
          onFocus={() => {
            setQuery('')
            setActive(0)
            setOpen(true)
          }}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setOpen(true)
              setActive((current) => Math.max(0, Math.min(filtered.length - 1, current + 1)))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActive((current) => Math.max(0, current - 1))
            } else if (event.key === 'Enter' && open && filtered[active]) {
              event.preventDefault()
              choose(filtered[active])
            } else if (event.key === 'Escape') {
              setOpen(false)
              setQuery('')
            }
          }}
        />
        <ChevronDown size={15} aria-hidden="true" />
      </div>
      {open && !disabled && (
        <div className="library-options" id={listId} role="listbox" aria-label={`Channel ${channel} loudspeaker library`}>
          {filtered.length ? filtered.map((entry, index) => (
            <button
              type="button"
              id={`${listId}-${entry.id}`}
              role="option"
              aria-selected={entry.id === selectedId}
              className={index === active ? 'library-option library-option--active' : 'library-option'}
              key={entry.id}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(entry)}
            >
              <span className={`library-category library-category--${entry.category === 'Subwoofer' ? 'sub' : 'full'}`}>{entry.category}</span>
              <span className="library-option-copy">
                <strong>{entry.brand} {entry.modelName}</strong>
                <small>{entry.processingPreset || 'No processing preset listed'} · {entry.contributor}</small>
              </span>
              {entry.id === selectedId && <Check size={15} aria-hidden="true" />}
            </button>
          )) : <p className="library-empty">No matching measurement. Try a brand, model, preset, or contributor.</p>}
        </div>
      )}
    </div>
  )
}
