import { useState, type ReactElement } from 'react'
import {
  Backpack,
  BookOpen,
  HardHat,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tent,
  Volume2,
  Watch,
} from 'lucide-react'
import {
  recommendBikeSize,
  type DecathlonProduct,
  type ExpertiseLevel,
  type ProductId,
  type ProductModel,
  type ProductSku,
  type ReadingMode,
} from './logic.ts'
import styles from './DecathlonPage.module.css'

const PRODUCT_LABELS: Readonly<Record<ProductId, string>> = {
  chaussettes: 'Chaussettes RS 100',
  velo: 'Gravel Van Rysel AF',
  casque: 'Casque RoadR 500',
  tente: 'Tente 2 Seconds',
  montre: 'Montre Kiprun GPS 900',
  sac: 'Sac Quechua 20L',
  toyota: 'Land Cruiser du QG',
  housse: 'Housse QrX16',
  bracelet: 'Bracelet NamibPulse X1',
  gourde: 'Gourde Jidoka',
}

export interface TextHelper {
  readonly t: (text: string) => string
}

interface ToolbarProps extends TextHelper {
  readonly productId: ProductId
  readonly visibleProducts: readonly DecathlonProduct[]
  readonly searchQuery: string
  readonly level: ExpertiseLevel
  readonly readingMode: ReadingMode
  readonly onSearchChange: (query: string) => void
  readonly onSelectProduct: (id: ProductId) => void
  readonly onSelectLevel: (level: ExpertiseLevel) => void
  readonly onToggleReading: () => void
  readonly onSpeak: () => void
}

export function DecathlonToolbar({
  productId,
  visibleProducts,
  searchQuery,
  level,
  readingMode,
  onSearchChange,
  onSelectProduct,
  onSelectLevel,
  onToggleReading,
  onSpeak,
  t,
}: ToolbarProps): ReactElement {
  return (
    <section className={styles.toolbar} aria-label="Contrôles Caméléon Decathlon">
      <div className={styles.searchRow}>
        <label className={styles.searchWrap}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Rechercher un produit (montre, vélo, casque, sac…)"
            aria-label="Rechercher un produit"
            className={styles.searchInput}
          />
        </label>

        <div className={styles.group}>
          <button type="button" className={styles.btn} aria-pressed={level === 'expert'} onClick={() => onSelectLevel('expert')}>
            {t('Expert')}
          </button>
          <button type="button" className={styles.btn} aria-pressed={level === 'debutant'} onClick={() => onSelectLevel('debutant')}>
            {t('Débutant')}
          </button>
          <button type="button" className={styles.btn} aria-pressed={readingMode === 'easy'} onClick={onToggleReading}>
            <BookOpen size={15} aria-hidden="true" />
            {t('Lecture épurée')}
          </button>
          <button type="button" className={styles.btn} onClick={onSpeak}>
            <Volume2 size={15} aria-hidden="true" />
            {t('Écouter')}
          </button>
        </div>
      </div>

      <div className={styles.group}>
        {visibleProducts.length > 0 ? (
          visibleProducts.map((item) => (
            <button
              key={item.id}
              type="button"
              className={styles.btn}
              aria-pressed={productId === item.id}
              onClick={() => onSelectProduct(item.id)}
            >
              {PRODUCT_LABELS[item.id]}
            </button>
          ))
        ) : (
          <span className={styles.muted}>{`Aucun produit trouvé pour « ${searchQuery} »`}</span>
        )}
      </div>
    </section>
  )
}

interface VariantControlsProps extends TextHelper {
  readonly product: DecathlonProduct
  readonly modelIndex: number
  readonly skuIndex: number
  readonly packCount: number
  readonly heightCm: number
  readonly onSelectModel: (index: number) => void
  readonly onSelectSku: (index: number) => void
  readonly onSelectPack: (packs: number) => void
  readonly onChangeHeight: (height: number) => void
}

export function VariantControls({
  product,
  modelIndex,
  skuIndex,
  packCount,
  heightCm,
  onSelectModel,
  onSelectSku,
  onSelectPack,
  onChangeHeight,
  t,
}: VariantControlsProps): ReactElement {
  const model = product.models[modelIndex] ?? product.models[0]
  const recSize = recommendBikeSize(heightCm)

  return (
    <div>
      {product.models.length > 1 ? (
        <>
          <span className={styles.label}>{t('Coloris')}</span>
          <div className={styles.group}>
            {product.models.map((item, idx) => (
              <button key={item.id} type="button" className={styles.btn} aria-pressed={idx === modelIndex} onClick={() => onSelectModel(idx)}>
                {t(item.colorLabel)}
              </button>
            ))}
          </div>
        </>
      ) : null}

      {product.kind === 'technical' ? (
        <>
          <label className={styles.label} htmlFor="rider-height-slider">
            {t('Guide des tailles intelligent')}
          </label>
          <div className={styles.sliderRow}>
            <input
              id="rider-height-slider"
              type="range"
              min={155}
              max={200}
              value={heightCm}
              aria-label="Taille du cycliste en cm"
              className={styles.slider}
              onChange={(event) => onChangeHeight(Number(event.target.value))}
            />
            <span className={styles.muted}>{`${heightCm} cm → Taille ${recSize}`}</span>
          </div>
        </>
      ) : null}

      <span className={styles.label}>{t(product.kind === 'essential' ? 'Pointure' : 'Taille / Version')}</span>
      <div className={styles.group}>
        {(model?.skus ?? []).map((sku, idx) => (
          <button key={sku.id} type="button" className={styles.btn} aria-pressed={idx === skuIndex} onClick={() => onSelectSku(idx)}>
            {product.kind === 'technical' && sku.size === recSize ? `${sku.size} ★` : t(sku.size)}
          </button>
        ))}
      </div>

      {product.kind === 'essential' ? (
        <>
          <span className={styles.label}>{t('Quantité de lots')}</span>
          <div className={styles.group}>
            {[1, 2, 3].map((packs) => (
              <button key={`pack-${packs}`} type="button" className={styles.btn} aria-pressed={packCount === packs} onClick={() => onSelectPack(packs)}>
                {t(`${packs} lot${packs > 1 ? 's' : ''} (${packs * 3} paires)`)}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}

interface SimplifyControlsProps extends TextHelper {
  readonly simplifyStep: number
  readonly isSimplifying: boolean
  readonly sku: ProductSku
  /** Article imaginaire : aucun stock à annoncer. */
  readonly imaginary?: boolean
  readonly onSimplify: () => void
  readonly onReset: () => void
}

export function SimplifyControls({
  simplifyStep,
  isSimplifying,
  sku,
  imaginary = false,
  onSimplify,
  onReset,
  t,
}: SimplifyControlsProps): ReactElement {
  return (
    <div className={styles.group}>
      <button type="button" className={`${styles.btn} ${styles.btnAccent}`} disabled={isSimplifying} onClick={onSimplify}>
        <SlidersHorizontal size={15} aria-hidden="true" />
        {isSimplifying ? 'Simplification…' : 'Simplifier le texte'}
      </button>

      {simplifyStep > 0 ? (
        <button type="button" className={styles.btn} onClick={onReset}>
          <RotateCcw size={15} aria-hidden="true" />
          Remettre normal
        </button>
      ) : null}

      {imaginary ? null : (
        <span className={styles.muted}>
          {t(sku.online ? `En stock · ${sku.stores} magasins` : 'Voir disponibilité magasin')}
        </span>
      )}
    </div>
  )
}

function renderArtworkIcon(kind: DecathlonProduct['kind']): ReactElement {
  if (kind === 'headgear') return <HardHat size={72} strokeWidth={1.5} aria-hidden="true" />
  if (kind === 'wearable') return <Watch size={72} strokeWidth={1.5} aria-hidden="true" />
  if (kind === 'backpack') return <Backpack size={72} strokeWidth={1.5} aria-hidden="true" />
  return <Tent size={72} strokeWidth={1.5} aria-hidden="true" />
}

interface ProductVisualProps extends TextHelper {
  readonly product: DecathlonProduct
  readonly model: ProductModel
}

interface GalleryState {
  readonly modelId: string
  readonly index: number
  readonly broken: boolean
}

export function ProductVisual({ product, model, t }: ProductVisualProps): ReactElement {
  const [gallery, setGallery] = useState<GalleryState>({ modelId: model.id, index: 0, broken: false })
  const isSameModel = gallery.modelId === model.id
  const activeIndex = isSameModel && gallery.index < model.images.length ? gallery.index : 0
  const isBroken = isSameModel && gallery.broken
  const activeSrc = model.images[activeIndex]

  if (!activeSrc || isBroken) {
    return (
      <div className={`${styles.mediaBox} ${styles.artworkBox}`}>
        {renderArtworkIcon(product.kind)}
        <span className={styles.artworkCaption}>{`${t(product.brand)} · ${t(model.colorLabel)}`}</span>
      </div>
    )
  }

  return (
    <div className={styles.galleryWrap}>
      <div className={styles.mediaBox}>
        <img
          src={activeSrc}
          alt={`${product.name} — ${model.colorLabel} (${activeIndex + 1}/${model.images.length})`}
          fetchPriority="high"
          decoding="async"
          onError={() => setGallery({ modelId: model.id, index: activeIndex, broken: true })}
        />
      </div>
      {model.images.length > 1 ? (
        <fieldset className={styles.thumbStrip} aria-label="Angles du produit">
          {model.images.map((src, idx) => (
            <button
              key={src}
              type="button"
              className={styles.thumbBtn}
              aria-pressed={idx === activeIndex}
              aria-label={`Photo ${idx + 1} sur ${model.images.length}`}
              onClick={() => setGallery({ modelId: model.id, index: idx, broken: false })}
            >
              <img src={src} alt="" fetchPriority="low" decoding="async" />
            </button>
          ))}
        </fieldset>
      ) : null}
    </div>
  )
}
