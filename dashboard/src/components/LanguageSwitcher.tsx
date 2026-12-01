import { useTranslation, type Lang } from '../i18n/LanguageProvider';

const LANGS: Lang[] = ['fr', 'ar', 'en'];

const LanguageSwitcher = () => {
  const { lang, setLang, t } = useTranslation();

  return (
    <div className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5" role="group" aria-label={t('common.language')}>
      {LANGS.map(code => (
        <button
          key={code}
          onClick={() => setLang(code)}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors
            ${lang === code
              ? 'bg-white text-slate-800 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
            }`}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
};

export default LanguageSwitcher;
