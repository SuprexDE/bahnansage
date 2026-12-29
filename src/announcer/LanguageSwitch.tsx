import { languages, type Language } from "./catalogue";
import { Flag } from "./Flag";
import { languageNames } from "./looks";

interface LanguageSwitchProps {
  label: string;
  value: Language;
  onChange: (language: Language) => void;
}

export function LanguageSwitch({
  label,
  value,
  onChange,
}: LanguageSwitchProps) {
  return (
    <div className="ab-flags" role="group" aria-label={label}>
      {languages.map((language) => (
        <button
          key={language}
          type="button"
          aria-label={languageNames[language]}
          title={languageNames[language]}
          aria-pressed={language === value}
          onClick={() => {
            onChange(language);
          }}
        >
          <Flag language={language} />
        </button>
      ))}
    </div>
  );
}
