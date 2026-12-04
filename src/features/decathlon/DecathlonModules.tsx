import type { ReactElement } from 'react'
import { SimplifyControls, VariantControls, type TextHelper } from './DecathlonControls.tsx'
import {
  buildAdaptedCopy,
  computeDiscountPercent,
  computePackPrice,
  prioritizeReviews,
  type DecathlonProduct,
  type ExpertiseLevel,
  type ProductModel,
  type ProductSku,
  type ReadingMode,
} from './logic.ts'
import styles from './DecathlonPage.module.css'

/** Notes à la française : « 4,76/5 », pas « 4.76/5 ». */
const RATING_FORMAT = new Intl.NumberFormat('fr-FR')
/** Masses carbone à deux décimales, à la française : « 1,45 kg ». */
const KG_FORMAT = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export interface ResolvedSelection {
  readonly product: DecathlonProduct
  readonly model: ProductModel
  readonly sku: ProductSku
}

function formatEuro(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} €`
}

function getDisplayedPrice(product: DecathlonProduct, sku: ProductSku, packCount: number): number {
  if (product.kind === 'essential') {
    return computePackPrice(sku.price, packCount).total
  }
  return sku.price
}

interface ProductMainCardProps extends TextHelper {
  readonly selection: ResolvedSelection
  readonly level: ExpertiseLevel
  readonly readingMode: ReadingMode
  readonly modelIndex: number
  readonly skuIndex: number
  readonly packCount: number
  readonly heightCm: number
  readonly displayedText: string
  readonly simplifyStep: number
  readonly isSimplifying: boolean
  readonly onSelectModel: (index: number) => void
  readonly onSelectSku: (index: number) => void
  readonly onSelectPack: (packs: number) => void
  readonly onChangeHeight: (height: number) => void
  readonly onSimplify: () => void
  readonly onResetSimplify: () => void
}

export function ProductMainCard({
  selection,
  level,
  readingMode,
  modelIndex,
  skuIndex,
  packCount,
  heightCm,
  displayedText,
  simplifyStep,
  isSimplifying,
  onSelectModel,
  onSelectSku,
  onSelectPack,
  onChangeHeight,
  onSimplify,
  onResetSimplify,
  t,
}: ProductMainCardProps): ReactElement {
  const { product, sku } = selection
  const adapted = buildAdaptedCopy(product, level, readingMode)
  const displayPrice = getDisplayedPrice(product, sku, packCount)
  const discount = computeDiscountPercent(sku.price, sku.previousPrice)

  return (
    <div className={styles.card}>
      <p className={styles.eyebrow}>{t(product.brand)}</p>
      <h1 className={styles.title}>{t(product.name)}</h1>

      <div className={styles.metaRow}>
        {product.imaginary ? (
          <span className={styles.muted}>{t('Article imaginaire de l’expédition · ni prix ni note')}</span>
        ) : (
          <>
            <span className={styles.price}>{formatEuro(displayPrice)}</span>
            {sku.previousPrice ? <span className={styles.oldPrice}>{formatEuro(sku.previousPrice)}</span> : null}
            {discount > 0 ? <span className={styles.discount}>{`−${discount} %`}</span> : null}
            <span className={styles.muted}>{`★ ${RATING_FORMAT.format(product.rating)}/5 (${product.reviewCount} ${t('avis')})`}</span>
          </>
        )}
      </div>

      <output className={styles.pitch} data-testid="product-pitch">
        {displayedText}
      </output>

      <SimplifyControls
        simplifyStep={simplifyStep}
        isSimplifying={isSimplifying}
        sku={sku}
        imaginary={product.imaginary}
        onSimplify={onSimplify}
        onReset={onResetSimplify}
        t={t}
      />

      <VariantControls
        product={product}
        modelIndex={modelIndex}
        skuIndex={skuIndex}
        packCount={packCount}
        heightCm={heightCm}
        onSelectModel={onSelectModel}
        onSelectSku={onSelectSku}
        onSelectPack={onSelectPack}
        onChangeHeight={onChangeHeight}
        t={t}
      />

      {adapted.showJargonHelp || simplifyStep > 0 ? (
        <div className={styles.glossary}>
          <span className={styles.label}>{t('Glossaire simplifié')}</span>
          <ul className={styles.list}>
            {product.jargon.map((entry) => (
              <li key={entry.term} className={styles.listItem}>
                <strong>{`${t(entry.term)} : `}</strong>
                <span className={styles.muted}>{t(entry.plain)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

interface SecondaryModulesProps extends TextHelper {
  readonly product: DecathlonProduct
  readonly model: ProductModel
  readonly level: ExpertiseLevel
  readonly activeSpecId: string
  readonly onSelectSpec: (id: string) => void
}

export function SecondaryModules({
  product,
  model,
  level,
  activeSpecId,
  onSelectSpec,
  t,
}: SecondaryModulesProps): ReactElement {
  const orderedReviews = prioritizeReviews(product.reviews, level)
  const activeSpec = product.specs.find((spec) => spec.id === activeSpecId) ?? product.specs[0]

  return (
    <div className={styles.modules} data-testid="secondary-modules">
      {product.specs.length > 1 && activeSpec ? (
        <section className={styles.card}>
          <h2 className={styles.subtitle}>{t('Fiches techniques officielles')}</h2>
          <div className={styles.group} role="tablist" aria-label="Spécifications techniques">
            {product.specs.map((spec) => (
              <button
                key={spec.id}
                type="button"
                role="tab"
                className={styles.btn}
                aria-selected={spec.id === activeSpec.id}
                onClick={() => onSelectSpec(spec.id)}
              >
                {t(spec.title)}
              </button>
            ))}
          </div>
          <p className={styles.specPanel} role="tabpanel">
            {t(activeSpec.body)}
          </p>
        </section>
      ) : null}

      <section className={styles.card}>
        <h2 className={styles.subtitle}>{t('Écosystème, réparabilité & impact')}</h2>
        <ul className={styles.list}>
          <li className={styles.listItem}>{t(product.guarantee)}</li>
          {product.carbon ? (
            <li className={styles.listItem}>
              {t(`Impact carbone : ${KG_FORMAT.format(product.carbon.total)} kg CO₂e (usage ${KG_FORMAT.format(product.carbon.use)} kg)`)}
            </li>
          ) : null}
          {model.sparePartsUrl ? (
            <li className={styles.listItem}>
              <a href={model.sparePartsUrl} target="_blank" rel="noopener noreferrer" className={styles.link}>
                {t('Pièces détachées & atelier Decathlon')}
              </a>
            </li>
          ) : null}
          {product.accessories.map((acc) => (
            <li key={acc} className={styles.listItem}>
              {t(acc)}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.card}>
        <h2 className={styles.subtitle}>{t(`Avis priorisés (${level === 'debutant' ? 'Débutant' : 'Expert'})`)}</h2>
        <ul className={styles.list}>
          {orderedReviews.map((review) => (
            <li key={review.id} className={styles.listItem}>
              <strong>{`${t(review.author)} · ${review.score}`}</strong>
              <p className={styles.muted}>{t(review.text)}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
