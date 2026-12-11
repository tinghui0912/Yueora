import React, { useEffect, useState } from 'react';
import {
  EDITOR_COMMANDS,
  EDITOR_SHORTCUT_GROUPS,
  KEY_LABELS_SHARP,
  KEY_LABELS_FLAT,
} from '@/lib/editorConfig';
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
import { Badge } from '@/components/ui/badge';
import { Notice } from '@/components/patterns/Notice';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const ACCIDENTAL_COUNTS = ['0', '1', '2', '3', '4', '5', '6', '7'];
const TIME_DENOMINATORS = ['1', '2', '4', '8', '16'];

export function CustomKeyDialog({
  open,
  onOpenChange,
  targetLabel = 'Selected Measure',
  onApply,
}) {
  const [accType, setAccType] = useState('sharp');
  const [count, setCount] = useState('0');
  const [mode, setMode] = useState('major');

  useEffect(() => {
    if (open) {
      setAccType('sharp');
      setCount('2');
      setMode('major');
    }
  }, [open]);

  const numericCount = Number(count) || 0;
  const resolvedId =
    numericCount === 0
      ? 'C / Am'
      : accType === 'sharp'
        ? KEY_LABELS_SHARP[numericCount] || 'C / Am'
        : KEY_LABELS_FLAT[numericCount] || 'C / Am';

  const [majPart, minPart] = resolvedId.split(' / ');
  const modeSummary =
    numericCount === 0
      ? mode === 'major'
        ? 'C Major (0)'
        : 'A Minor (0)'
      : `${mode === 'major' ? `${majPart} Major` : `${minPart?.replace(/\s*\(.*/, '')} Minor`} (${numericCount}${accType === 'sharp' ? '♯' : '♭'})`;

  const handleSubmit = (e) => {
    e.preventDefault();
    onApply(resolvedId, modeSummary);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-qa="custom-key-dialog">
        <DialogHeader>
          <DialogTitle>Custom Key Signature</DialogTitle>
          <DialogDescription>
            Configure a standard key signature (0–7 sharps or flats) for {targetLabel}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Accidental Type</Label>
              <Select value={accType} onValueChange={setAccType}>
                <SelectTrigger data-qa="custom-key-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sharp">Sharps (♯)</SelectItem>
                  <SelectItem value="flat">Flats (♭)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Accidentals (0–7)</Label>
              <Select value={count} onValueChange={setCount}>
                <SelectTrigger data-qa="custom-key-count"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ACCIDENTAL_COUNTS.map((n) => (
                    <SelectItem key={n} value={n}>
                      {n} {n === '0' ? '(Natural)' : accType === 'sharp' ? '♯' : '♭'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Tonality</Label>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger data-qa="custom-key-mode"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="major">Major</SelectItem>
                <SelectItem value="minor">Minor</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Notice tone="muted" padding="sm">
            <span className="type-detail text-ink-secondary">Preview: </span>
            <span className="type-body-small font-semibold text-ink-primary" data-qa="custom-key-preview">
              {modeSummary}
            </span>
          </Notice>

          <DialogFooter>
            <Button type="button" intent="secondary" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" intent="primary" size="sm" data-qa="custom-key-apply-btn">
              Apply Key
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CustomTimeDialog({
  open,
  onOpenChange,
  targetLabel = 'Selected Measure',
  onApply,
}) {
  const [numerator, setNumerator] = useState('5');
  const [denominator, setDenominator] = useState('8');

  useEffect(() => {
    if (open) {
      setNumerator('5');
      setDenominator('8');
    }
  }, [open]);

  const parsedNum = Number(numerator);
  const isValid = Number.isInteger(parsedNum) && parsedNum >= 1 && parsedNum <= 32 && TIME_DENOMINATORS.includes(denominator);
  const meterStr = isValid ? `${parsedNum}/${denominator}` : '—';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValid) return;
    onApply(meterStr);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-qa="custom-time-dialog">
        <DialogHeader>
          <DialogTitle>Custom Time Signature</DialogTitle>
          <DialogDescription>
            Set a custom meter numerator (1–32) and beat unit for {targetLabel}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="custom-time-num">Numerator (Beats)</Label>
              <Input
                id="custom-time-num"
                type="number"
                min={1}
                max={32}
                value={numerator}
                onChange={(e) => setNumerator(e.target.value)}
                data-qa="custom-time-num"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Denominator (Unit)</Label>
              <Select value={denominator} onValueChange={setDenominator}>
                <SelectTrigger data-qa="custom-time-den"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIME_DENOMINATORS.map((d) => (
                    <SelectItem key={d} value={d}>/{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {!isValid ? (
            <Notice tone="danger" padding="sm">
              Enter an integer numerator between 1 and 32.
            </Notice>
          ) : (
            <Notice tone="muted" padding="sm">
              <span className="type-detail text-ink-secondary">Preview: </span>
              <span className="type-body-small font-semibold text-ink-primary" data-qa="custom-time-preview">
                {meterStr}
              </span>
            </Notice>
          )}

          <DialogFooter>
            <Button type="button" intent="secondary" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" intent="primary" size="sm" disabled={!isValid} data-qa="custom-time-apply-btn">
              Apply Meter
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InsertMultipleMeasuresDialog({
  open,
  onOpenChange,
  measureNumber = 1,
  onConfirm,
}) {
  const [count, setCount] = useState('2');
  const [position, setPosition] = useState('after');

  useEffect(() => {
    if (open) {
      setCount('2');
      setPosition('after');
    }
  }, [open]);

  const parsedCount = Number(count);
  const isValid = Number.isInteger(parsedCount) && parsedCount >= 1 && parsedCount <= 16;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValid) return;
    onConfirm(parsedCount, position);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" data-qa="insert-measures-dialog">
        <DialogHeader>
          <DialogTitle>Insert Multiple Measures</DialogTitle>
          <DialogDescription>
            Insert empty Piano Grand Staff measures relative to Measure {measureNumber}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="insert-measures-count">Number of Measures (1–16)</Label>
            <Input
              id="insert-measures-count"
              type="number"
              min={1}
              max={16}
              value={count}
              onChange={(e) => setCount(e.target.value)}
              data-qa="insert-measures-count-input"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Position</Label>
            <Select value={position} onValueChange={setPosition}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="after">After Measure {measureNumber}</SelectItem>
                <SelectItem value="before">Before Measure {measureNumber}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" intent="secondary" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" intent="primary" size="sm" disabled={!isValid} data-qa="confirm-insert-measures-btn">
              Insert Measures
            </Button>
          </DialogFooter>
        </form>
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
          <CommandInput placeholder="Search commands (Add Measure, Change Clef, Toggle Staccato...)" data-qa="editor-command-input" />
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
            Active desktop keyboard shortcuts for Yueora Piano Score Editor.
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
            Engraving &amp; notation exchange formats for &ldquo;{scoreTitle}&rdquo;.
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
