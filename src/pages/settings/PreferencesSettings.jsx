import { Field } from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/select';
import { usePrototypeStore } from '@/stores/prototypeStore';
import SettingsSection from '@/components/patterns/SettingsSection';
import { Surface } from '@/components/patterns/Surface';
import {
  FOLLOW_INPUTS,
  PERFORMANCE_INPUTS,
  PERFORMANCE_RECORDINGS,
  PRACTICE_MODES,
} from '@/lib/practiceOptions';

export default function PreferencesSettings() {
  const prefs = usePrototypeStore((s) => s.preferences) || {};
  const update = usePrototypeStore((s) => s.updatePreferences);

  const practiceMode = prefs.practiceMode === 'performance' ? 'performance' : 'follow';
  const inputOptions = practiceMode === 'follow' ? FOLLOW_INPUTS : PERFORMANCE_INPUTS;
  const inputSource = prefs.inputSource === 'midi' ? 'midi' : 'microphone';
  const performanceRecording = prefs.performanceRecording || 'off';

  const selectedModeDesc =
    PRACTICE_MODES.find((o) => o.value === practiceMode)?.description || '';
  const selectedInputDesc =
    inputOptions.find((o) => o.value === inputSource)?.description || '';
  const selectedRecordingDesc =
    practiceMode === 'follow'
      ? 'Recorded audio or video applies when Performance mode is used.'
      : PERFORMANCE_RECORDINGS.find((o) => o.value === performanceRecording)?.description || '';

  return (
    <Surface asChild divided border="none" tone="canvas" radius="none">
      <div>
        <SettingsSection
          title="Practice defaults"
          desc="Default options preselected when you start a session."
        >
          <div className="max-w-md space-y-4">
            <Field
              label="Practice mode"
              htmlFor="pref-practice-mode"
              description={selectedModeDesc}
            >
              <NativeSelect
                id="pref-practice-mode"
                value={practiceMode}
                onChange={(e) => update({ practiceMode: e.target.value })}
                data-qa="pref-practice-mode"
              >
                {PRACTICE_MODES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <Field
              label="Input source"
              htmlFor="pref-input-source"
              description={selectedInputDesc}
            >
              <NativeSelect
                id="pref-input-source"
                value={inputSource}
                onChange={(e) => update({ inputSource: e.target.value })}
                data-qa="pref-input-source"
              >
                {inputOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <Field
              label="Performance recording"
              htmlFor="pref-performance-recording"
              description={selectedRecordingDesc}
            >
              <NativeSelect
                id="pref-performance-recording"
                value={performanceRecording}
                onChange={(e) => update({ performanceRecording: e.target.value })}
                data-qa="pref-performance-recording"
              >
                {PERFORMANCE_RECORDINGS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
        </SettingsSection>

        <SettingsSection title="Language" desc="Interface language.">
          <div className="max-w-md">
            <Field label="Language" htmlFor="pref-language">
              <NativeSelect
                id="pref-language"
                value={prefs.language || 'English'}
                onChange={(e) => update({ language: e.target.value })}
              >
                <option value="English">English</option>
                <option value="中文">中文</option>
              </NativeSelect>
            </Field>
          </div>
        </SettingsSection>
      </div>
    </Surface>
  );
}