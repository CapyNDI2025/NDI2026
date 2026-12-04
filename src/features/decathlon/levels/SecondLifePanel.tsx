import type { ReactElement } from 'react'
import type { TextHelper } from '../DecathlonControls.tsx'
import deca from '../DecathlonPage.module.css'
import type { ProductId } from '../logic.ts'
import { secondLifeFor, SOURCE_LABELS, type LifeItem } from './secondLife.ts'
import styles from './levels.module.css'

interface SecondLifePanelProps extends TextHelper {
  readonly productId: ProductId
}

function LifeBody({ item, t }: { readonly item: LifeItem } & TextHelper): ReactElement {
  if (!item.href) return <p className={deca.muted}>{t(item.body)}</p>
  return (
    <p className={deca.muted}>
      <a href={item.href} target="_blank" rel="noopener noreferrer" className={deca.link}>
        {t(item.body)}
      </a>
    </p>
  )
}

/** Niveau 2 : une seconde vie propre à chaque produit (le gravel ne se recycle pas comme une chaussette). */
export function SecondLifePanel({ productId, t }: SecondLifePanelProps): ReactElement | null {
  const plan = secondLifeFor(productId)
  if (!plan) return null

  return (
    <section className={`${deca.card} ${styles.wide}`} aria-labelledby="second-life-title" data-testid="second-life">
      <h2 id="second-life-title" className={deca.subtitle}>
        {t(plan.heading)}
      </h2>
      <p className={deca.muted}>{t(plan.intro)}</p>
      <ul className={`${deca.list} ${styles.lifeGrid}`}>
        {plan.items.map((item) => (
          <li key={item.id} className={deca.listItem} data-source={item.source}>
            <span className={styles.source}>{t(SOURCE_LABELS[item.source])}</span>
            <strong>{t(item.title)}</strong>
            <LifeBody item={item} t={t} />
          </li>
        ))}
      </ul>
    </section>
  )
}
