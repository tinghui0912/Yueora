import { Check, ChevronDown, Globe } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePrototypeStore } from '@/stores/prototypeStore';

const LANGUAGE_OPTIONS = [
  { id: 'en', value: 'English', label: 'English' },
  { id: 'zh', value: '中文', label: '中文' },
];

/**
 * HelpLanguageSwitcher — Internationalization language selector for HelpCenterHeader.
 * Reads and persists the active UI language preference via prototypeStore.
 */
export function HelpLanguageSwitcher() {
  const language = usePrototypeStore((s) => s.preferences?.language || 'English');
  const updatePreferences = usePrototypeStore((s) => s.updatePreferences);

  const currentOption =
    LANGUAGE_OPTIONS.find((opt) => opt.value === language) || LANGUAGE_OPTIONS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-qa="help-language-switcher"
          data-language={currentOption.value}
          aria-label={`Language: ${currentOption.label}`}
          className="inline-flex h-control-xl md:h-12 shrink-0 items-center gap-1.5 rounded-control px-2.5 sm:px-3.5 type-label font-bold text-ink-primary transition-colors hover:bg-neutral-hover hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Globe className="icon-sm shrink-0 text-ink-secondary" aria-hidden="true" />
          <span className="hidden sm:inline">{currentOption.label}</span>
          <ChevronDown className="icon-xs shrink-0 text-ink-tertiary" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-40"
        data-qa="help-language-menu"
      >
        {LANGUAGE_OPTIONS.map((opt) => {
          const isSelected = opt.value === currentOption.value;
          return (
            <DropdownMenuItem
              key={opt.value}
              onClick={() => updatePreferences({ language: opt.value })}
              aria-checked={isSelected}
              role="menuitemradio"
              data-qa={`help-language-option-${opt.id}`}
              className="flex items-center justify-between gap-2 cursor-pointer"
            >
              <span>{opt.label}</span>
              {isSelected && <Check className="icon-xs text-brand" aria-hidden="true" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default HelpLanguageSwitcher;
