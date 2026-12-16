import React, { useEffect, useRef } from 'react';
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
  PAGE_LAYOUT_PRESETS,
  VOICE_OPTIONS,
} from '@/lib/editorConfig';
import { stepToPitchName } from '@/lib/editorScoreMock';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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

export function NoteInspectorPanel({
  note,
  onChange,
  onMoveToVoice,
  onConvertToRest = undefined,
}) {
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
        <InspectorField label="Voice Layer (Move)">
          <Select
            value={String(note.voice ?? 1)}
            onValueChange={(v) => onMoveToVoice?.(Number(v))}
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
          onCheckedChange={(v) =>
            onChange({
              ...note,
              grace: v || undefined,
              graceType: v ? note.graceType || 'acciaccatura' : undefined,
            })
          }
          qa="inspector-note-grace"
        />
        {note.grace && (
          <InspectorField label="Grace Style">
            <Select
              value={note.graceType || 'acciaccatura'}
              onValueChange={(v) => onChange({ ...note, grace: true, graceType: v })}
            >
              <SelectTrigger className="w-full type-body-small" data-qa="inspector-note-grace-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="acciaccatura">Acciaccatura (slashed)</SelectItem>
                <SelectItem value="appoggiatura">Appoggiatura (unslashed)</SelectItem>
              </SelectContent>
            </Select>
          </InspectorField>
        )}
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

      {onConvertToRest && (
        <div className="pt-1">
          <Button intent="secondary" size="xs" className="w-full" onClick={onConvertToRest} data-qa="inspector-convert-to-rest">
            Convert to Rest
          </Button>
        </div>
      )}
    </div>
  );
}

export function RestInspectorPanel({ rest, onChange, onMoveToVoice }) {
  const durationLabel = REST_DURATIONS.find((d) => d.id === rest.duration)?.label || 'Quarter Rest';
  const handLabel = rest.staff === 1 ? 'LH (Left Hand)' : 'RH (Right Hand)';

  return (
    <div className="space-y-3" data-qa="inspector-rest">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary">{durationLabel}</p>
        <p className="type-detail text-ink-secondary mt-0.5">
          {handLabel} · Measure {(rest.measure ?? 0) + 1} · Voice {rest.voice ?? 1}
        </p>
      </div>

      <InspectorField label="Rest Duration">
        <Select value={rest.duration} onValueChange={(v) => onChange({ ...rest, duration: v })}>
          <SelectTrigger className="w-full type-body-small" data-qa="inspector-rest-duration"><SelectValue /></SelectTrigger>
          <SelectContent>
            {REST_DURATIONS.map((d) => <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      <div className="space-y-1.5">
        <InspectorSwitchRow
          label="Dotted"
          checked={rest.dotted}
          onCheckedChange={(v) => onChange({ ...rest, dotted: v || undefined, doubleDotted: v ? undefined : rest.doubleDotted })}
        />
        <InspectorSwitchRow
          label="Double Dotted"
          checked={rest.doubleDotted}
          onCheckedChange={(v) => onChange({ ...rest, doubleDotted: v || undefined, dotted: v ? undefined : rest.dotted })}
        />
      </div>

      <InspectorField label="Voice Layer (Move)">
        <Select value={String(rest.voice ?? 1)} onValueChange={(v) => onMoveToVoice?.(Number(v))}>
          <SelectTrigger className="w-full type-body-small" data-qa="inspector-rest-voice"><SelectValue /></SelectTrigger>
          <SelectContent>
            {VOICE_OPTIONS.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>
    </div>
  );
}

export function ConnectionInspectorPanel({ kind = 'tie', sourceNote, targetNote }) {
  const isSlur = kind === 'slur';
  const formatEndpoint = (note) => {
    if (!note) return 'Unknown endpoint';
    const pitch = `${stepToPitchName(note.step)}${note.octave ?? 4}`;
    const hand = note.staff === 1 ? 'LH' : 'RH';
    return `${pitch} · ${hand} · Measure ${(note.measure ?? 0) + 1} · V${note.voice ?? 1}`;
  };

  return (
    <div className="space-y-3" data-qa={isSlur ? 'inspector-slur' : 'inspector-tie'}>
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary">
          {isSlur ? 'Slur Phrase' : 'Tie Connection'}
        </p>
        <p className="type-detail text-ink-secondary mt-0.5">
          {isSlur ? 'Connects notes with legato phrasing.' : 'Sustains duration across tied noteheads.'}
        </p>
      </div>

      <div className="space-y-2 rounded-control border border-line-subtle bg-surface-panel px-3 py-2.5">
        <div>
          <p className="type-caption text-ink-tertiary">Source Note</p>
          <p className="type-body-small font-medium text-ink-primary">{formatEndpoint(sourceNote)}</p>
        </div>
        <div className="border-t border-line-subtle pt-2">
          <p className="type-caption text-ink-tertiary">Destination Note</p>
          <p className="type-body-small font-medium text-ink-primary">{formatEndpoint(targetNote)}</p>
        </div>
      </div>

      <p className="type-detail text-ink-tertiary">
        Use the Delete tool in the top toolbar (or Del key) to remove only this {isSlur ? 'slur' : 'tie'}.
      </p>
    </div>
  );
}

export function MeasureInspectorPanel({
  measure,
  onChangeMeasure,
  onOpenCustomKey,
  onOpenCustomTime,
}) {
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
            onValueChange={(v) => {
              if (v === 'custom') onOpenCustomTime?.();
              else onChangeMeasure(measure.index, { timeSignature: v === 'inherit' ? null : v });
            }}
          >
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-measure-time"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="inherit">Inherit</SelectItem>
              {TIME_SIGNATURE_TOOLS.filter((t) => t.id !== 'custom-time').map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
              ))}
              <SelectItem value="custom">Custom Meter...</SelectItem>
            </SelectContent>
          </Select>
        </InspectorField>

        <InspectorField label="Key Change">
          <Select
            value={measure.keySignature || 'inherit'}
            onValueChange={(v) => {
              if (v === 'custom') onOpenCustomKey?.();
              else onChangeMeasure(measure.index, { keySignature: v === 'inherit' ? null : v });
            }}
          >
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-measure-key"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="inherit">Inherit</SelectItem>
              {STANDARD_KEYS.map((k) => (
                <SelectItem key={k.id} value={k.id}>{k.id}</SelectItem>
              ))}
              <SelectItem value="custom">Custom Key...</SelectItem>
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
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-measure-width"><SelectValue /></SelectTrigger>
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
        <InspectorField label="Chord Symbol">
          <Input
            value={measure.chordSymbol || ''}
            placeholder="e.g. Am7"
            onChange={(e) => onChangeMeasure(measure.index, { chordSymbol: e.target.value || null })}
          />
        </InspectorField>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <InspectorField label="Rehearsal Mark">
          <Input
            value={measure.rehearsalMark || ''}
            placeholder="e.g. A, B"
            onChange={(e) => onChangeMeasure(measure.index, { rehearsalMark: e.target.value || null })}
          />
        </InspectorField>
        <InspectorField label="Expression Text">
          <Input
            value={measure.expressionText || ''}
            placeholder="e.g. espressivo"
            onChange={(e) => onChangeMeasure(measure.index, { expressionText: e.target.value || null })}
          />
        </InspectorField>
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
          Supported voices: {(staff.voices || [1, 2, 3, 4]).join(', ')}
        </p>
      </div>
    </div>
  );
}

export function ScoreInspectorPanel({
  metadata,
  focusTempoSignal = 0,
  onChangeMetadata,
  onOpenCustomKey,
  onOpenCustomTime,
}) {
  const tempoRef = useRef(null);

  useEffect(() => {
    if (focusTempoSignal > 0 && tempoRef.current) {
      tempoRef.current.focus();
      tempoRef.current.select?.();
    }
  }, [focusTempoSignal]);

  const activePreset = PAGE_LAYOUT_PRESETS.find((p) => p.id === metadata.pageLayout) || PAGE_LAYOUT_PRESETS[0];

  const handleSizeOrOrientChange = (nextSize, nextOrient) => {
    const combined = `${nextSize} ${nextOrient}`;
    onChangeMetadata({
      pageSize: nextSize,
      pageOrientation: nextOrient,
      pageLayout: combined,
    });
  };

  return (
    <div className="space-y-4" data-qa="inspector-score">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary truncate">{metadata.title}</p>
        <p className="type-detail text-ink-secondary mt-0.5">{metadata.composer}</p>
      </div>

      {/* 1. Score Identity */}
      <div className="space-y-2.5">
        <p className="type-caption text-ink-tertiary">Score Identity</p>
        <InspectorField label="Title">
          <Input
            value={metadata.title || ''}
            onChange={(e) => onChangeMetadata({ title: e.target.value })}
            data-qa="inspector-score-title-input"
          />
        </InspectorField>
        <InspectorField label="Subtitle">
          <Input
            value={metadata.subtitle || ''}
            onChange={(e) => onChangeMetadata({ subtitle: e.target.value })}
            data-qa="inspector-score-subtitle-input"
          />
        </InspectorField>
        <InspectorField label="Description">
          <Textarea
            rows={2}
            value={metadata.description || ''}
            onChange={(e) => onChangeMetadata({ description: e.target.value })}
            data-qa="inspector-score-description-input"
          />
        </InspectorField>
      </div>

      {/* 2. Credits */}
      <div className="space-y-2.5 border-t border-line-subtle pt-3">
        <p className="type-caption text-ink-tertiary">Credits</p>
        <InspectorField label="Composer">
          <Input
            value={metadata.composer || ''}
            onChange={(e) => onChangeMetadata({ composer: e.target.value })}
            data-qa="inspector-score-composer-input"
          />
        </InspectorField>
        <div className="grid grid-cols-2 gap-2">
          <InspectorField label="Lyricist">
            <Input
              value={metadata.lyricist || ''}
              onChange={(e) => onChangeMetadata({ lyricist: e.target.value })}
            />
          </InspectorField>
          <InspectorField label="Arranger">
            <Input
              value={metadata.arranger || ''}
              onChange={(e) => onChangeMetadata({ arranger: e.target.value })}
              data-qa="inspector-score-arranger-input"
            />
          </InspectorField>
        </div>
        <InspectorField label="Copyright">
          <Input
            value={metadata.copyright || ''}
            onChange={(e) => onChangeMetadata({ copyright: e.target.value })}
            data-qa="inspector-score-copyright-input"
          />
        </InspectorField>
      </div>

      {/* 3. Playback */}
      <div className="space-y-2.5 border-t border-line-subtle pt-3">
        <p className="type-caption text-ink-tertiary">Playback</p>
        <div className="grid grid-cols-2 gap-2">
          <InspectorField label="Initial Tempo (BPM)">
            <Input
              ref={tempoRef}
              type="number"
              min={24}
              max={260}
              value={metadata.initialTempo}
              onChange={(e) => onChangeMetadata({ initialTempo: Number(e.target.value) || 72 })}
              data-qa="inspector-score-tempo"
            />
          </InspectorField>
          <InspectorField label="Tempo Expression">
            <Input
              value={metadata.tempoText || ''}
              onChange={(e) => onChangeMetadata({ tempoText: e.target.value })}
            />
          </InspectorField>
        </div>
      </div>

      {/* 4. Notation Defaults */}
      <div className="space-y-2.5 border-t border-line-subtle pt-3">
        <p className="type-caption text-ink-tertiary">Notation Defaults</p>
        <InspectorField label="Initial Key Signature">
          <Select
            value={metadata.initialKey}
            onValueChange={(v) => {
              if (v === 'custom') onOpenCustomKey?.();
              else onChangeMetadata({ initialKey: v });
            }}
          >
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-score-key"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STANDARD_KEYS.map((k) => (
                <SelectItem key={k.id} value={k.id}>{k.label}</SelectItem>
              ))}
              <SelectItem value="custom">Custom Key Signature...</SelectItem>
            </SelectContent>
          </Select>
        </InspectorField>
        <InspectorField label="Initial Time Signature">
          <Select
            value={metadata.initialTime}
            onValueChange={(v) => {
              if (v === 'custom') onOpenCustomTime?.();
              else onChangeMetadata({ initialTime: v });
            }}
          >
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-score-time"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TIME_SIGNATURE_TOOLS.filter((t) => t.id !== 'custom-time').map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
              ))}
              <SelectItem value="custom">Custom Time Signature...</SelectItem>
            </SelectContent>
          </Select>
        </InspectorField>
      </div>

      {/* 5. Page Layout Settings */}
      <div className="space-y-2.5 border-t border-line-subtle pt-3">
        <p className="type-caption text-ink-tertiary">Page Settings</p>
        <InspectorField label="Page Layout Preset">
          <Select
            value={activePreset.id}
            onValueChange={(v) => {
              const found = PAGE_LAYOUT_PRESETS.find((p) => p.id === v);
              if (found) {
                onChangeMetadata({
                  pageLayout: found.id,
                  pageSize: found.size,
                  pageOrientation: found.orientation,
                });
              }
            }}
          >
            <SelectTrigger className="w-full type-body-small" data-qa="inspector-score-page-layout"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PAGE_LAYOUT_PRESETS.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InspectorField>
        <div className="grid grid-cols-2 gap-2">
          <InspectorField label="Page Size">
            <Select
              value={metadata.pageSize || activePreset.size}
              onValueChange={(v) => handleSizeOrOrientChange(v, metadata.pageOrientation || activePreset.orientation)}
            >
              <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="A4">A4</SelectItem>
                <SelectItem value="Letter">Letter</SelectItem>
              </SelectContent>
            </Select>
          </InspectorField>
          <InspectorField label="Orientation">
            <Select
              value={metadata.pageOrientation || activePreset.orientation}
              onValueChange={(v) => handleSizeOrOrientChange(metadata.pageSize || activePreset.size, v)}
            >
              <SelectTrigger className="w-full type-body-small"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Portrait">Portrait</SelectItem>
                <SelectItem value="Landscape">Landscape</SelectItem>
              </SelectContent>
            </Select>
          </InspectorField>
        </div>
      </div>
    </div>
  );
}

export function MultiSelectionInspectorPanel({
  selectedItems = [],
  onChangeDuration,
  onMoveToVoice,
  onChangeArticulation,
}) {
  const hasNotes = selectedItems.some((n) => n.type !== 'rest');
  const hasRests = selectedItems.some((n) => n.type === 'rest');
  const allNotes = hasNotes && !hasRests;
  const allRests = hasRests && !hasNotes;

  const durations = Array.from(new Set(selectedItems.map((n) => n.duration)));
  const voices = Array.from(new Set(selectedItems.map((n) => String(n.voice ?? 1))));
  const articulations = Array.from(new Set(selectedItems.map((n) => n.articulation || 'none')));

  const commonDuration = durations.length === 1 ? durations[0] : 'mixed';
  const commonVoice = voices.length === 1 ? voices[0] : 'mixed';
  const commonArt = articulations.length === 1 ? articulations[0] : 'mixed';
  const durationOptions = allRests ? REST_DURATIONS : NOTE_DURATIONS;

  return (
    <div className="space-y-3" data-qa="inspector-multi">
      <div className="rounded-control border border-line-subtle bg-surface-canvas px-3.5 py-2.5">
        <p className="type-body-small font-semibold text-ink-primary">
          {selectedItems.length} {allNotes ? 'notes' : allRests ? 'rests' : 'elements'} selected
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
            {durationOptions.map((d) => <SelectItem key={d.id} value={d.id}>{d.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      <InspectorField label="Move Selection to Voice">
        <Select value={commonVoice} onValueChange={(v) => v !== 'mixed' && onMoveToVoice?.(Number(v))}>
          <SelectTrigger className="w-full type-body-small" data-qa="inspector-multi-voice"><SelectValue /></SelectTrigger>
          <SelectContent>
            {commonVoice === 'mixed' && <SelectItem value="mixed">Mixed value</SelectItem>}
            {VOICE_OPTIONS.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </InspectorField>

      {allNotes ? (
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
      ) : (
        <div className="rounded-control border border-line-subtle bg-surface-panel px-3 py-2">
          <p className="type-detail text-ink-tertiary">
            Note-only properties (Articulation, Pitch, Accidental) require a Note-only selection.
          </p>
        </div>
      )}
    </div>
  );
}
