import React from 'react';
import {
  NOTE_DURATIONS,
  REST_DURATIONS,
  ACCIDENTALS,
  PIANO_CLEF_TOOLS,
  TIME_SIGNATURE_TOOLS,
  KEY_SIGNATURE_TOOLS,
  BARLINE_TOOLS,
  DYNAMICS_TOOLS,
  ARTICULATION_TOOLS,
  ORNAMENT_TOOLS,
  PIANO_TECHNIQUE_TOOLS,
  VOICE_OPTIONS,
} from '@/lib/editorConfig';
import { stepToPitchName } from '@/lib/editorScoreMock';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const PITCHES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const OCTAVES = ['1', '2', '3', '4', '5', '6', '7'];
const STEMS = [
  { v: 'auto', label: 'Auto' },
  { v: 'up', label: 'Up' },
  { v: 'down', label: 'Down' },
];
const BEAMS = [
  { v: 'auto', label: 'Auto' },
  { v: 'start', label: 'Start beam' },
  { v: 'continue', label: 'Continue beam' },
  { v: 'end', label: 'End beam' },
];
const FINGERS = ['—', '1', '2', '3', '4', '5'];

const PEDAL_OPTIONS = PIANO_TECHNIQUE_TOOLS.filter((t) => t.kind === 'pedal');
const OTTAVA_OPTIONS = PIANO_TECHNIQUE_TOOLS.filter((t) => t.kind === 'ottava');
const STANDARD_KEYS = KEY_SIGNATURE_TOOLS.filter((k) => !k.id.includes('custom') && !k.id.includes('change'));

export function InspectorField({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="type-label font-medium text-ink-secondary">{label}</Label>
      {children}
    </div>
  );
}

export function InspectorSwitchRow({ label, checked, onCheckedChange, qa = undefined }) {
  return (
    <div className="flex items-center justify-between rounded-control border border-line-subtle bg-surface-panel px-3 py-2">
      <Label className="type-label font-medium text-ink-secondary">{label}</Label>
      <Switch checked={Boolean(checked)} onCheckedChange={onCheckedChange} data-qa={qa} />
    </div>
  );
}

export function NoteInspectorPanel({ note, onChange, onDelete = undefined }) {
  const pitch = stepToPitchName(note.step);
  const durationLabel = NOTE_DURATIONS.find((d) => d.id === note.duration)?.label || 'Quarter Note';
  const handLabel = note.staff === 1 ? 'LH (Left Hand)' : 'RH (Right Hand)';

  return (
    <div className="space-y-3" data-qa="inspector-note">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="type-body-small font-semibold text-ink-primary">
            {pitch}{note.octave ?? 4} · {durationLabel}
          </p>
          <Badge variant="secondary" shape="pill">Voice {note.voice ?? 1}</Badge>
        </div>
        <p className="type-detail text-ink-secondary mt-0.5">
          {handLabel} · Measure {(note.measure ?? 0) + 1}
          {note.dotted ? ' · Dotted' : note.doubleDotted ? ' · Double Dotted' : ''}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Pitch">
          <Select
            value={pitch}
            onValueChange={(v) => onChange({ ...note, step: PITCHES.indexOf(v) + (note.step >= 7 ? 7 : 0) })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>{PITCHES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
          </Select>
        </InspectorField>

        <InspectorField label="Octave">
          <Select
            value={String(note.octave ?? 4)}
            onValueChange={(v) => onChange({ ...note, octave: Number(v) })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>{OCTAVES.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
        </InspectorField>
      </div>

      <InspectorField label="Accidental">
        <Select
          value={note.accidental || 'none'}
          onValueChange={(v) => onChange({ ...note, accidental: v === 'none' ? undefined : v })}
        >
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">— None</SelectItem>
            {ACCIDENTALS.map((a) => (
              <SelectItem key={a.id} value={a.id}>{a.symbol} {a.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InspectorField>

      <InspectorField label="Duration">
        <Select value={note.duration} onValueChange={(v) => onChange({ ...note, duration: v })}>
          <SelectTrigger className="w-full type-body-small" data-qa="inspector-note-duration"><SelectValue /></SelectTrigger>
          <SelectContent>
            {NOTE_DURATIONS.map((d) => <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      <div className="space-y-1.5">
        <InspectorSwitchRow
          label="Dotted"
          checked={note.dotted}
          onCheckedChange={(v) => onChange({ ...note, dotted: v || undefined, doubleDotted: v ? undefined : note.doubleDotted })}
        />
        <InspectorSwitchRow
          label="Double Dotted"
          checked={note.doubleDotted}
          onCheckedChange={(v) => onChange({ ...note, doubleDotted: v || undefined, dotted: v ? undefined : note.dotted })}
        />
        <InspectorSwitchRow
          label="Tuplet"
          checked={note.tuplet}
          onCheckedChange={(v) => onChange({ ...note, tuplet: v || undefined })}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Voice">
          <Select
            value={String(note.voice ?? 1)}
            onValueChange={(v) => onChange({ ...note, voice: Number(v) })}
          >
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-note-voice"><SelectValue /></SelectTrigger>
            <SelectContent>
              {VOICE_OPTIONS.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </InspectorField>

        <InspectorField label="Fingering">
          <Select value={note.finger ?? '—'} onValueChange={(v) => onChange({ ...note, finger: v === '—' ? undefined : v })}>
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-note-finger"><SelectValue /></SelectTrigger>
            <SelectContent>{FINGERS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
          </Select>
        </InspectorField>
      </div>

      {note.finger && (
        <InspectorSwitchRow
          label="Parenthesized Fingering (n)"
          checked={note.fingerParenthesized}
          onCheckedChange={(v) => onChange({ ...note, fingerParenthesized: v || undefined })}
          qa="inspector-note-finger-paren"
        />
      )}

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Articulation">
          <Select
            value={note.articulation || 'none'}
            onValueChange={(v) => onChange({ ...note, articulation: v === 'none' ? undefined : v })}
          >
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-note-articulation"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— None</SelectItem>
              {ARTICULATION_TOOLS.map((art) => (
                <SelectItem key={art.id} value={art.id}>{art.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InspectorField>

        <InspectorField label="Ornament">
          <Select
            value={note.ornament || 'none'}
            onValueChange={(v) => onChange({ ...note, ornament: v === 'none' ? undefined : v })}
          >
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-note-ornament"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— None</SelectItem>
              {ORNAMENT_TOOLS.filter((o) => o.id !== 'grace').map((orn) => (
                <SelectItem key={orn.id} value={orn.id}>{orn.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InspectorField>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Stem Direction">
          <Select value={note.stem ?? 'auto'} onValueChange={(v) => onChange({ ...note, stem: v })}>
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>{STEMS.map((s) => <SelectItem key={s.v} value={s.v}>{s.label}</SelectItem>)}</SelectContent>
          </Select>
        </InspectorField>
        <InspectorField label="Beam">
          <Select value={note.beam || 'auto'} onValueChange={(v) => onChange({ ...note, beam: v === 'auto' ? undefined : v })}>
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>{BEAMS.map((b) => <SelectItem key={b.v} value={b.v}>{b.label}</SelectItem>)}</SelectContent>
          </Select>
        </InspectorField>
      </div>

      <div className="space-y-1.5">
        <InspectorSwitchRow
          label="Grace Note"
          checked={note.grace}
          onCheckedChange={(v) => onChange({ ...note, grace: v || undefined })}
        />
        <InspectorSwitchRow
          label="Tie"
          checked={note.tieTo}
          onCheckedChange={(v) => onChange({ ...note, tieTo: v ? (note.tieTo || 'pending') : undefined })}
        />
        <InspectorSwitchRow
          label="Slur"
          checked={note.slurTo}
          onCheckedChange={(v) => onChange({ ...note, slurTo: v ? (note.slurTo || 'pending') : undefined })}
        />
      </div>

      <InspectorField label="Lyrics / Note Annotation">
        <Input
          value={note.lyric || note.noteText || ''}
          placeholder="Optional syllable or expression..."
          onChange={(e) => onChange({ ...note, lyric: e.target.value || undefined })}
        />
      </InspectorField>

      {onDelete && (
        <Button intent="danger" size="xs" className="w-full" onClick={() => onDelete(note.id)}>
          Delete note
        </Button>
      )}
    </div>
  );
}

export function RestInspectorPanel({ rest, onChange, onDelete = undefined }) {
  const durationLabel = REST_DURATIONS.find((d) => d.id === rest.duration)?.label || 'Quarter Rest';
  const handLabel = rest.staff === 1 ? 'LH (Left Hand)' : 'RH (Right Hand)';

  return (
    <div className="space-y-3" data-qa="inspector-rest">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary">{durationLabel}</p>
        <p className="type-detail text-ink-secondary mt-0.5">
          {handLabel} · Measure {(rest.measure ?? 0) + 1} · Offset x={rest.x ?? 40}
        </p>
      </div>

      <InspectorField label="Rest Duration">
        <Select value={rest.duration} onValueChange={(v) => onChange({ ...rest, duration: v })}>
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            {REST_DURATIONS.map((d) => <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      <InspectorSwitchRow
        label="Dotted"
        checked={rest.dotted}
        onCheckedChange={(v) => onChange({ ...rest, dotted: v || undefined })}
      />

      <InspectorField label="Voice">
        <Select value={String(rest.voice ?? 1)} onValueChange={(v) => onChange({ ...rest, voice: Number(v) })}>
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            {VOICE_OPTIONS.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      {onDelete && (
        <Button intent="danger" size="xs" className="w-full" onClick={() => onDelete(rest.id)}>
          Delete rest
        </Button>
      )}
    </div>
  );
}

export function MeasureInspectorPanel({ measure, onChangeMeasure, onMeasureAction }) {
  return (
    <div className="space-y-3" data-qa="inspector-measure">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary">Measure {measure.number}</p>
        <p className="type-detail text-ink-secondary mt-0.5">
          Barline: {measure.barline || 'single'} {measure.timeSignature ? `· Meter ${measure.timeSignature}` : ''}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Time Signature">
          <Select
            value={measure.timeSignature || 'inherit'}
            onValueChange={(v) => onChangeMeasure(measure.index, { timeSignature: v === 'inherit' ? null : v })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="inherit">Inherit</SelectItem>
              {TIME_SIGNATURE_TOOLS.filter((t) => t.id !== 'custom-time').map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InspectorField>

        <InspectorField label="Key Change">
          <Select
            value={measure.keySignature || 'inherit'}
            onValueChange={(v) => onChangeMeasure(measure.index, { keySignature: v === 'inherit' ? null : v })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="inherit">Inherit</SelectItem>
              {STANDARD_KEYS.map((k) => (
                <SelectItem key={k.id} value={k.id}>{k.id}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InspectorField>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Barline Type">
          <Select
            value={measure.barline || 'single'}
            onValueChange={(v) => onChangeMeasure(measure.index, { barline: v })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>
              {BARLINE_TOOLS.map((b) => <SelectItem key={b.id} value={b.id}>{b.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </InspectorField>

        <InspectorField label="Repeat / Nav">
          <Select
            value={measure.repeat || 'none'}
            onValueChange={(v) => onChangeMeasure(measure.index, { repeat: v === 'none' ? null : v })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              <SelectItem value="volta-1">1st Ending</SelectItem>
              <SelectItem value="volta-2">2nd Ending</SelectItem>
              <SelectItem value="segno">Segno (𝄋)</SelectItem>
              <SelectItem value="coda">Coda (𝄌)</SelectItem>
              <SelectItem value="dc">D.C.</SelectItem>
              <SelectItem value="ds">D.S.</SelectItem>
              <SelectItem value="fine">Fine</SelectItem>
            </SelectContent>
          </Select>
        </InspectorField>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Dynamic">
          <Select
            value={measure.dynamic || 'none'}
            onValueChange={(v) => onChangeMeasure(measure.index, { dynamic: v === 'none' ? null : v })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— None</SelectItem>
              {DYNAMICS_TOOLS.filter((d) => !['cresc', 'dim', 'hairpin'].includes(d.id)).map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InspectorField>

        <InspectorField label="Piano Pedal">
          <Select
            value={measure.pedal || 'none'}
            onValueChange={(v) => onChangeMeasure(measure.index, { pedal: v === 'none' ? null : v })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— None</SelectItem>
              {PEDAL_OPTIONS.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.shortLabel}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InspectorField>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Ottava Line">
          <Select
            value={measure.ottava || 'none'}
            onValueChange={(v) => onChangeMeasure(measure.index, { ottava: v === 'none' ? null : v })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— None</SelectItem>
              {OTTAVA_OPTIONS.map((o) => (
                <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InspectorField>

        <InspectorField label="Measure Width">
          <Select
            value={String(measure.widthWeight || 1)}
            onValueChange={(v) => onChangeMeasure(measure.index, { widthWeight: Number(v) })}
          >
            <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="0.85">Compact (85%)</SelectItem>
              <SelectItem value="1">Standard (100%)</SelectItem>
              <SelectItem value="1.25">Spacious (125%)</SelectItem>
            </SelectContent>
          </Select>
        </InspectorField>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Tempo Text">
          <Input
            value={measure.tempoMark || ''}
            placeholder="e.g. rit., a tempo"
            onChange={(e) => onChangeMeasure(measure.index, { tempoMark: e.target.value || null })}
          />
        </InspectorField>
        <InspectorField label="Rehearsal / Chord">
          <Input
            value={measure.chordSymbol || ''}
            placeholder="e.g. Am7"
            onChange={(e) => onChangeMeasure(measure.index, { chordSymbol: e.target.value || null })}
          />
        </InspectorField>
      </div>

      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <Button intent="secondary" size="xs" onClick={() => onMeasureAction('add-before')} data-qa="inspector-add-before">
          Insert Before
        </Button>
        <Button intent="secondary" size="xs" onClick={() => onMeasureAction('add-after')} data-qa="inspector-add-after">
          Insert After
        </Button>
        <Button intent="secondary" size="xs" onClick={() => onMeasureAction('duplicate')} data-qa="inspector-duplicate-measure">
          Duplicate
        </Button>
        <Button intent="danger" size="xs" onClick={() => onMeasureAction('delete')} data-qa="inspector-delete-measure">
          Delete
        </Button>
      </div>
    </div>
  );
}

export function StaffInspectorPanel({ staff, onChangeStaff }) {
  const handSummary = staff.role === 'lh' || staff.index === 1 ? 'LH (Left Hand)' : 'RH (Right Hand)';

  return (
    <div className="space-y-3" data-qa="inspector-staff">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary">Piano · {staff.name}</p>
        <p className="type-detail text-ink-secondary mt-0.5">
          {handSummary} · {staff.clef === 'bass' ? 'Bass' : 'Treble'} clef
        </p>
      </div>

      <InspectorField label="Clef">
        <Select
          value={staff.clef}
          onValueChange={(v) => onChangeStaff(staff.id, { clef: v })}
        >
          <SelectTrigger className="w-full type-body-small" data-qa="inspector-staff-clef"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PIANO_CLEF_TOOLS.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      <div className="rounded-control border border-line-subtle bg-surface-panel px-3 py-2">
        <p className="type-label font-medium text-ink-secondary">Voice Configuration</p>
        <p className="mt-0.5 type-detail text-ink-tertiary">
          Active voices: {(staff.voices || [1, 2, 3, 4]).join(', ')}
        </p>
      </div>
    </div>
  );
}

export function ScoreInspectorPanel({ metadata, onChangeMetadata, onOpenScoreInfo }) {
  return (
    <div className="space-y-3" data-qa="inspector-score">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary truncate">{metadata.title}</p>
        <p className="type-detail text-ink-secondary mt-0.5">{metadata.composer}</p>
      </div>

      <InspectorField label="Title">
        <Input value={metadata.title} onChange={(e) => onChangeMetadata({ title: e.target.value })} />
      </InspectorField>
      <InspectorField label="Subtitle">
        <Input value={metadata.subtitle} onChange={(e) => onChangeMetadata({ subtitle: e.target.value })} />
      </InspectorField>
      <InspectorField label="Composer">
        <Input value={metadata.composer} onChange={(e) => onChangeMetadata({ composer: e.target.value })} />
      </InspectorField>
      <InspectorField label="Lyricist">
        <Input value={metadata.lyricist} onChange={(e) => onChangeMetadata({ lyricist: e.target.value })} />
      </InspectorField>
      <InspectorField label="Initial Tempo (BPM)">
        <Input
          type="number"
          value={metadata.initialTempo}
          onChange={(e) => onChangeMetadata({ initialTempo: Number(e.target.value) || 72 })}
        />
      </InspectorField>
      <InspectorField label="Initial Key Signature">
        <Select value={metadata.initialKey} onValueChange={(v) => onChangeMetadata({ initialKey: v })}>
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STANDARD_KEYS.map((k) => (
              <SelectItem key={k.id} value={k.id}>{k.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InspectorField>
      <InspectorField label="Initial Time Signature">
        <Select value={metadata.initialTime} onValueChange={(v) => onChangeMetadata({ initialTime: v })}>
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            {TIME_SIGNATURE_TOOLS.filter((t) => t.id !== 'custom-time').map((t) => (
              <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InspectorField>
      <InspectorField label="Page Layout">
        <Select value={metadata.pageLayout} onValueChange={(v) => onChangeMetadata({ pageLayout: v })}>
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="A4 Portrait">A4 Portrait</SelectItem>
            <SelectItem value="Letter Portrait">Letter Portrait</SelectItem>
            <SelectItem value="A4 Landscape">A4 Landscape</SelectItem>
          </SelectContent>
        </Select>
      </InspectorField>

      <Button intent="secondary" size="xs" className="w-full" onClick={onOpenScoreInfo}>
        Open Full Score Information
      </Button>
    </div>
  );
}

export function MultiSelectionInspectorPanel({
  selectedItems = [],
  onChangeDuration,
  onChangeVoice,
  onChangeArticulation,
  onCopy,
  onDeleteSelected,
}) {
  const durations = Array.from(new Set(selectedItems.map((n) => n.duration)));
  const voices = Array.from(new Set(selectedItems.map((n) => String(n.voice ?? 1))));
  const articulations = Array.from(new Set(selectedItems.map((n) => n.articulation || 'none')));

  const commonDuration = durations.length === 1 ? durations[0] : 'mixed';
  const commonVoice = voices.length === 1 ? voices[0] : 'mixed';
  const commonArt = articulations.length === 1 ? articulations[0] : 'mixed';

  return (
    <div className="space-y-3" data-qa="inspector-multi">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary">
          {selectedItems.length} items selected
        </p>
        <p className="type-detail text-ink-secondary mt-0.5">
          {commonDuration === 'mixed' ? 'Mixed durations' : 'Uniform duration'} ·{' '}
          {commonVoice === 'mixed' ? 'Mixed voices' : `Voice ${commonVoice}`}
        </p>
      </div>

      <InspectorField label="Common Duration">
        <Select value={commonDuration} onValueChange={(v) => v !== 'mixed' && onChangeDuration(v)}>
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            {commonDuration === 'mixed' && <SelectItem value="mixed">Mixed value</SelectItem>}
            {NOTE_DURATIONS.map((d) => <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      <InspectorField label="Voice">
        <Select value={commonVoice} onValueChange={(v) => v !== 'mixed' && onChangeVoice(Number(v))}>
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            {commonVoice === 'mixed' && <SelectItem value="mixed">Mixed value</SelectItem>}
            {VOICE_OPTIONS.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      <InspectorField label="Articulation">
        <Select value={commonArt} onValueChange={(v) => v !== 'mixed' && onChangeArticulation(v === 'none' ? undefined : v)}>
          <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
          <SelectContent>
            {commonArt === 'mixed' && <SelectItem value="mixed">Mixed value</SelectItem>}
            <SelectItem value="none">— None</SelectItem>
            {ARTICULATION_TOOLS.map((art) => (
              <SelectItem key={art.id} value={art.id}>{art.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InspectorField>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button intent="secondary" size="xs" onClick={onCopy}>Copy</Button>
        <Button intent="danger" size="xs" onClick={onDeleteSelected}>Bulk Delete</Button>
      </div>
    </div>
  );
}
