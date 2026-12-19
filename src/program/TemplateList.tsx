import { useTranslation } from 'react-i18next'
import Icon from '../components/Icon'
import { TEMPLATES, fromTemplate, type Template } from '../lib/templates'
import { usePrograms } from '../store/programs'
import { useUi } from '../store/ui'

/** Ready-made weeks. Picking one adds a normal, editable program. */
export default function TemplateList({ onPicked }: { onPicked?: () => void }) {
  const { t } = useTranslation()
  const addAll = usePrograms((s) => s.addAll)
  const setDay = useUi((s) => s.setProgramDay)
  const pick = (tpl: Template) => {
    addAll([fromTemplate(tpl, t(`tpl.${tpl.id}.name`), (key, n) => t(`tpl.day.${key}`, { n }))])
    setDay(tpl.days[0].d)
    onPicked?.()
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {TEMPLATES.map((tpl) => (
        <li key={tpl.id}>
          <button className="flex w-full items-center gap-4 py-4 text-left" onClick={() => pick(tpl)}>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold">{t(`tpl.${tpl.id}.name`)}</span>
              <span className="flex flex-wrap gap-x-4 text-sm text-muted">
                <span>{t('tpl.perWeek', { count: tpl.days.length })}</span>
                <span>{t(`lv.${tpl.lv}`)}</span>
              </span>
              <span className="mt-1 block text-muted">{t(`tpl.${tpl.id}.body`)}</span>
            </span>
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <Icon name="plus" className="size-5" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
