import React, { useEffect, useState } from 'react';
import {
  INSTRUMENT_CATALOG,
  KEY_SIGNATURE_TOOLS,
  TIME_SIGNATURE_TOOLS,
  EDITOR_COMMANDS,
  EDITOR_SHORTCUT_GROUPS,
} from '@/lib/editorConfig';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Notice } from '@/components/patterns/Notice';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function ScoreInformationDialog({ open, onOpenChange, metadata, onApply }) {
  const [draft, setDraft] = useState(metadata);

  useEffect(() => {
    if (open) setDraft(metadata);
  }, [open, metadata]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onApply(draft);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto" data-qa="score-info-dialog">
        <DialogHeader>
          <DialogTitle>Score Information</DialogTitle>
          <DialogDescription>
            Update title, credits, and initial notation settings for this prototype engraving.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="score-info-title">Title</Label>
              <Input
                id="score-info-title"
                value={draft.title || ''}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                data-qa="score-info-title-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="score-info-subtitle">Subtitle</Label>
              <Input
                id="score-info-subtitle"
                value={draft.subtitle || ''}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                data-qa="score-info-subtitle-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="score-info-composer">Composer</Label>
              <Input
                id="score-info-composer"
                value={draft.composer || ''}
                onChange={(e) => setDraft({ ...draft, composer: e.target.value })}
                data-qa="score-info-composer-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="score-info-lyricist">Lyricist</Label>
              <Input
                id="score-info-lyricist"
                value={draft.lyricist || ''}
                onChange={(e) => setDraft({ ...draft, lyricist: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="score-info-arranger">Arranger</Label>
              <Input
                id="score-info-arranger"
                value={draft.arranger || ''}
                onChange={(e) => setDraft({ ...draft, arranger: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="score-info-copyright">Copyright</Label>
              <Input
                id="score-info-copyright"
                value={draft.copyright || ''}
                onChange={(e) => setDraft({ ...draft, copyright: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="score-info-desc">Description</Label>
            <Textarea
              id="score-info-desc"
              rows={2}
              value={draft.description || ''}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="score-info-tempo">Initial Tempo</Label>
              <Input
                id="score-info-tempo"
                type="number"
                value={draft.initialTempo || 72}
                onChange={(e) => setDraft({ ...draft, initialTempo: Number(e.target.value) || 72 })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Key Signature</Label>
              <Select
                value={draft.initialKey || 'C / Am'}
                onValueChange={(v) => setDraft({ ...draft, initialKey: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {KEY_SIGNATURE_TOOLS.filter((k) => !k.id.includes('custom') && !k.id.includes('change')).map((k) => (
                    <SelectItem key={k.id} value={k.id}>{k.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Time Signature</Label>
              <Select
                value={draft.initialTime || '3/4'}
                onValueChange={(v) => setDraft({ ...draft, initialTime: v })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIME_SIGNATURE_TOOLS.filter((t) => t.id !== 'custom-time').map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" intent="secondary" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" intent="primary" size="sm" data-qa="score-info-apply-btn">
              Apply
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InstrumentPickerDialog({ open, onOpenChange, onAddInstrument }) {
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState('All');
  const families = ['All', 'Keyboard', 'Strings', 'Woodwinds', 'Brass', 'Vocal', 'Percussion'];

  const filtered = INSTRUMENT_CATALOG.filter((item) => {
    const matchFamily = family === 'All' || item.family === family;
    const q = query.trim().toLowerCase();
    const matchQuery = !q || item.name.toLowerCase().includes(q) || item.family.toLowerCase().includes(q);
    return matchFamily && matchQuery;
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-qa="instrument-picker-dialog">
        <DialogHeader>
          <DialogTitle>Add Instrument</DialogTitle>
          <DialogDescription>
            Choose an instrument to add to this score prototype’s stave list.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <Input
            placeholder="Search instruments (Violin, Flute, Clarinet...)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-qa="instrument-search-input"
          />
          <div className="flex flex-wrap gap-1.5">
            {families.map((fam) => (
              <button
                key={fam}
                type="button"
                onClick={() => setFamily(fam)}
                className={cn(
                  'rounded-full border px-2.5 py-1 type-caption font-medium transition-colors',
                  family === fam
                    ? 'border-brand bg-brand-soft text-brand-soft-foreground'
                    : 'border-line-subtle bg-surface-panel text-ink-secondary hover:bg-neutral-hover'
                )}
              >
                {fam}
              </button>
            ))}
          </div>

          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-control border border-line-subtle bg-surface-canvas px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="type-body-small font-medium text-ink-primary">{item.name}</p>
                  <p className="type-detail text-ink-tertiary">
                    {item.family} · {item.defaultStaves.length} {item.defaultStaves.length === 1 ? 'staff' : 'staves'} · {item.transposition}
                  </p>
                </div>
                <Button
                  intent="secondary"
                  size="xs"
                  onClick={() => {
                    onAddInstrument(item);
                    onOpenChange(false);
                  }}
                >
                  Add
                </Button>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CommandPaletteDialog({ open, onOpenChange, onExecuteCommand }) {
  const categories = Array.from(new Set(EDITOR_COMMANDS.map((c) => c.category)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent padding="none" className="max-w-lg overflow-hidden" data-qa="editor-command-palette">
        <Command>
          <CommandInput placeholder="Search commands (Add Measure, Change Clef, Add Staccato...)" data-qa="editor-command-input" />
          <CommandList>
            <CommandEmpty>No matching notation command found.</CommandEmpty>
            {categories.map((cat) => (
              <CommandGroup key={cat} heading={cat}>
                {EDITOR_COMMANDS.filter((c) => c.category === cat).map((cmd) => (
                  <CommandItem
                    key={cmd.id}
                    value={`${cmd.label} ${cmd.category} ${cmd.description}`}
                    onSelect={() => {
                      onExecuteCommand(cmd);
                      onOpenChange(false);
                    }}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="type-body-small font-medium text-ink-primary">{cmd.label}</p>
                      <p className="truncate type-detail text-ink-tertiary">{cmd.description}</p>
                    </div>
                    {cmd.shortcut && (
                      <Badge variant="outline" shape="pill" className="shrink-0">{cmd.shortcut}</Badge>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

export function KeyboardShortcutsDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[82dvh] overflow-y-auto" data-qa="editor-shortcuts-dialog">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>
            Standard MuseScore / Dorico workflow keymap planned for Yueora Score Editor.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          {EDITOR_SHORTCUT_GROUPS.map((grp) => (
            <div key={grp.group} className="rounded-control border border-line-subtle bg-surface-canvas p-3 space-y-2">
              <p className="type-label font-semibold text-ink-primary">{grp.group}</p>
              <div className="space-y-1.5">
                {grp.items.map((item) => (
                  <div key={item.keys} className="flex items-center justify-between gap-2 type-detail">
                    <span className="text-ink-secondary">{item.action}</span>
                    <Badge variant="secondary" shape="pill" className="shrink-0">{item.keys}</Badge>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <DialogFooter>
          <Button intent="primary" size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ExportPrototypeDialog({ open, onOpenChange, scoreTitle }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-qa="editor-export-dialog">
        <DialogHeader>
          <DialogTitle>Export Score</DialogTitle>
          <DialogDescription>
            Engraving & notation exchange formats for &ldquo;{scoreTitle}&rdquo;.
          </DialogDescription>
        </DialogHeader>

        <Notice tone="muted" padding="md">
          Prototype Preview — full MusicXML, PDF engraving export, and MIDI rendering require the server engraving service and are disabled in this preview.
        </Notice>

        <div className="space-y-2">
          {[
            { name: 'MusicXML (.musicxml / .mxl)', status: 'Planned' },
            { name: 'Engraved PDF Folio', status: 'Planned' },
            { name: 'Standard MIDI (.mid)', status: 'Planned' },
          ].map((fmt) => (
            <div
              key={fmt.name}
              className="flex items-center justify-between rounded-control border border-line-subtle bg-surface-canvas px-3 py-2.5"
            >
              <span className="type-body-small font-medium text-ink-primary">{fmt.name}</span>
              <Badge variant="outline" shape="pill">{fmt.status}</Badge>
            </div>
          ))}
        </div>

        <DialogFooter>
          <Button intent="primary" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteMeasureDialog({ open, onOpenChange, measureNumber, onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" data-qa="delete-measure-dialog">
        <DialogHeader>
          <DialogTitle>Delete Measure {measureNumber}?</DialogTitle>
          <DialogDescription>
            This removes Measure {measureNumber} and its prototype notes from the active preview canvas.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button intent="secondary" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            intent="danger"
            size="sm"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
            data-qa="confirm-delete-measure-btn"
          >
            Delete Measure
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
