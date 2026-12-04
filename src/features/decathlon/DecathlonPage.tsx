import { useState, type ReactElement } from 'react'
import { AppShell } from '../../components/AppShell.tsx'
import { ComfortScope } from '../comfort/ComfortScope.tsx'
import { ComfortToggle } from '../comfort/ComfortToggle.tsx'
import { useComfortMode } from '../comfort/useComfortMode.ts'
import { simplifyForAge, simplifyTextWithAI } from './aiSimplifier.ts'
import { DECATHLON_CATALOG } from './catalog.ts'
import { DecathlonToolbar, ProductVisual } from './DecathlonControls.tsx'
import { ProductMainCard, SecondaryModules, type ResolvedSelection } from './DecathlonModules.tsx'
import { initialArticle, rememberArticle } from './gearLink.ts'
import { WatchDemoLink } from './WatchDemoLink.tsx'
import { ExpeditionLinkCard } from './ExpeditionLinkCard.tsx'
import {
  buildAdaptedCopy,
  buildVisualTheme,
  filterCatalog,
  recommendBikeSize,
  recommendedSkuIndex,
  type ExpertiseLevel,
  type ProductId,
  type ReadingMode,
  type WearZone,
} from './logic.ts'
import styles from './DecathlonPage.module.css'
import { PackOriginBanner } from './PackOriginBanner.tsx'
import { GravelGeometry } from './levels/GravelGeometry.tsx'
import { PartnerHeader } from './levels/PartnerHeader.tsx'
import { SecondLifePanel } from './levels/SecondLifePanel.tsx'
import { TypographyControls } from './levels/TypographyControls.tsx'
import { useTypography } from './levels/useTypography.ts'

const WEAR_LABELS: Readonly<Record<WearZone, string>> = {
  feet: 'Ancré aux pieds · Formes souples',
  ride: 'Horizon Vélo · Formes angulaires',
  head: 'Couronne Tête · Formes dôme',
  camp: 'Abri Bivouac · Formes tente',
  wrist: 'Cadran Poignet · Formes circulaires',
  back: 'Portage Dos · Silhouette verticale',
}

/** `skuIndex` à `null` : la taille du guide (`heightCm`) pour un article technique, sinon la première, tant que rien n'est choisi. */
function resolveSelection(
  productId: ProductId,
  modelIndex: number,
  skuIndex: number | null,
  heightCm: number,
): ResolvedSelection | null {
  const product = DECATHLON_CATALOG.find((item) => item.id === productId) ?? DECATHLON_CATALOG[0]
  const model = product?.models[modelIndex] ?? product?.models[0]
  const skus = model?.skus ?? []
  const sku = skus[skuIndex ?? recommendedSkuIndex(product, skus, heightCm)] ?? skus[0]
  if (!product || !model || !sku) return null
  return { product, model, sku }
}

function speakText(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel()
    return
  }
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'fr-FR'
  window.speechSynthesis.speak(utterance)
}

export function DecathlonPage(): ReactElement {
  const [productId, setProductId] = useState<ProductId>(initialArticle)
  const [searchQuery, setSearchQuery] = useState('')
  const [level, setLevel] = useState<ExpertiseLevel>('expert')
  const [readingMode, setReadingMode] = useState<ReadingMode>('standard')
  const [modelIndex, setModelIndex] = useState(0)
  const [skuIndex, setSkuIndex] = useState<number | null>(null)
  const [packCount, setPackCount] = useState(1)
  const [heightCm, setHeightCm] = useState(176)
  const [activeSpecId, setActiveSpecId] = useState('transmission')
  const [simplifyStep, setSimplifyStep] = useState(0)
  const [simplifiedPitch, setSimplifiedPitch] = useState<string | null>(null)
  const [isSimplifying, setIsSimplifying] = useState(false)
  const typography = useTypography()
  const comfort = useComfortMode()

  const visibleProducts = filterCatalog(DECATHLON_CATALOG, searchQuery)
  const selection = resolveSelection(productId, modelIndex, skuIndex, heightCm)
  if (!selection) {
    return <p>Catalogue indisponible.</p>
  }

  const { product, model } = selection
  const adapted = buildAdaptedCopy(product, level, readingMode)
  const theme = buildVisualTheme(product, model, readingMode)
  const t = (text: string): string => simplifyForAge(text, simplifyStep)
  const displayedText = simplifiedPitch ?? t(adapted.pitch)

  const resetSimplification = (): void => {
    setSimplifyStep(0)
    setSimplifiedPitch(null)
  }

  const handleSelectProduct = (nextId: ProductId): void => {
    setProductId(nextId)
    rememberArticle(nextId)
    setModelIndex(0)
    setSkuIndex(null)
    setPackCount(1)
    resetSimplification()
  }

  const handleSelectLevel = (nextLevel: ExpertiseLevel): void => {
    setLevel(nextLevel)
    resetSimplification()
  }

  const handleHeightChange = (nextHeight: number): void => {
    setHeightCm(nextHeight)
    const targetSize = recommendBikeSize(nextHeight)
    const matchIndex = model.skus.findIndex((item) => item.size === targetSize)
    if (matchIndex >= 0) {
      setSkuIndex(matchIndex)
    }
  }

  const handleSimplify = async (): Promise<void> => {
    setIsSimplifying(true)
    const nextStep = simplifyStep + 1
    const result = await simplifyTextWithAI(adapted.pitch, nextStep)
    setSimplifiedPitch(result.text)
    setSimplifyStep(nextStep)
    setIsSimplifying(false)
  }

  return (
    <AppShell current="equipement" headerActions={<ComfortToggle enabled={comfort.enabled} onToggle={comfort.toggle} />}>
      <ComfortScope enabled={comfort.enabled}>
        <section
          className={styles.page}
          data-testid="decathlon-view"
          data-theme="light"
          data-layout={product.kind}
          data-reading-mode={readingMode}
          data-expertise={level}
          data-wear-zone={theme.wearZone}
          data-shape={theme.shapeProfile}
          data-media-placement={theme.mediaPlacement}
          data-surface-mood={theme.surfaceMood}
          data-simplify-step={simplifyStep}
          style={typography.style}
        >
          <PartnerHeader />
          <PackOriginBanner />
          <DecathlonToolbar
            productId={product.id}
            visibleProducts={visibleProducts}
            searchQuery={searchQuery}
            level={level}
            readingMode={readingMode}
            onSearchChange={setSearchQuery}
            onSelectProduct={handleSelectProduct}
            onSelectLevel={handleSelectLevel}
            onToggleReading={() => setReadingMode((prev) => (prev === 'standard' ? 'easy' : 'standard'))}
            onSpeak={() => speakText(`${t(product.name)}. ${displayedText}`)}
            t={t}
          />
          <TypographyControls typography={typography} />

          <div className={styles.banner}>
            <span className={styles.badge}>{t(`Expédition Namib · ${WEAR_LABELS[theme.wearZone]}`)}</span>
            <span>
              {t(
                `Coloris ${model.colorLabel} · Profil ${level === 'debutant' ? 'Débutant' : 'Expert'} · Lecture ${readingMode === 'easy' ? 'épurée' : 'standard'}`,
              )}
            </span>
          </div>

          <div className={styles.stageGrid}>
            <div className={`${styles.card} ${styles.mediaArea}`}>
              <ProductVisual product={product} model={model} t={t} />
            </div>

            <div className={styles.detailsArea}>
              <ProductMainCard
                selection={selection}
                level={level}
                readingMode={readingMode}
                modelIndex={modelIndex}
                skuIndex={model.skus.indexOf(selection.sku)}
                packCount={packCount}
                heightCm={heightCm}
                displayedText={displayedText}
                simplifyStep={simplifyStep}
                isSimplifying={isSimplifying}
                onSelectModel={(idx) => {
                  setModelIndex(idx)
                  setSkuIndex(null)
                }}
                onSelectSku={setSkuIndex}
                onSelectPack={setPackCount}
                onChangeHeight={handleHeightChange}
                onSimplify={() => {
                  void handleSimplify()
                }}
                onResetSimplify={resetSimplification}
                t={t}
              />
              <WatchDemoLink productId={product.id} />
              <ExpeditionLinkCard productId={product.id} />
            </div>
          </div>

          {readingMode === 'standard' ? (
            <SecondaryModules
              product={product}
              model={model}
              level={level}
              activeSpecId={activeSpecId}
              onSelectSpec={setActiveSpecId}
              t={t}
            />
          ) : null}
          {readingMode === 'standard' ? (
            <>
              <GravelGeometry product={product} selectedSize={selection.sku.size} t={t} />
              <SecondLifePanel productId={product.id} t={t} />
            </>
          ) : null}
        </section>
      </ComfortScope>
    </AppShell>
  )
}
