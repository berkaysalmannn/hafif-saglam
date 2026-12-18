import { useTranslation } from 'react-i18next'

export default function SoonScreen({ which }: { which: 'exercises' | 'program' }) {
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-xl p-6 pt-10">
      <h1 className="display text-[2.5rem]">{t(`tabs.${which}`)}</h1>
      <p className="mt-6 font-semibold">{t('soon.title')}</p>
      <p className="text-muted">{t(`soon.${which}`)}</p>
    </div>
  )
}
