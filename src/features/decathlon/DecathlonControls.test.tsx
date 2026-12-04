import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DECATHLON_CATALOG } from './catalog.ts'
import { DecathlonToolbar, ProductVisual, SimplifyControls, VariantControls } from './DecathlonControls.tsx'

const identity = (text: string): string => text
const noop = (): void => undefined

describe('DecathlonControls', () => {
  it('sends to the store when a size is not sold online, and stays silent on an imaginary article', () => {
    const offline = DECATHLON_CATALOG[0]!.models[2]!.skus[0]!
    const { rerender } = render(<SimplifyControls simplifyStep={0} isSimplifying={false} sku={offline} onSimplify={noop} onReset={noop} t={identity} />)
    expect(screen.getByText('Voir disponibilité magasin')).toBeInTheDocument()

    rerender(<SimplifyControls simplifyStep={0} isSimplifying={false} sku={offline} imaginary onSimplify={noop} onReset={noop} t={identity} />)
    expect(screen.queryByText('Voir disponibilité magasin')).not.toBeInTheDocument()
  })

  it('falls back to the first model, then to no size, when the model index is out of range', () => {
    const shared = { skuIndex: 0, packCount: 1, heightCm: 176, onSelectModel: noop, onSelectSku: noop, onSelectPack: noop, onChangeHeight: noop, t: identity }
    const cover = DECATHLON_CATALOG.find((item) => item.id === 'housse')!
    const { rerender } = render(<VariantControls product={cover} modelIndex={5} {...shared} />)
    expect(screen.getByRole('button', { name: 'Taille QrX16' })).toBeInTheDocument()

    rerender(<VariantControls product={{ ...cover, models: [] }} modelIndex={0} {...shared} />)
    expect(screen.queryByRole('button', { name: 'Taille QrX16' })).not.toBeInTheDocument()
  })

  it('renders toolbar search, product tabs, empty state and callbacks', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn<(q: string) => void>()
    const onSelectProduct = vi.fn<(id: string) => void>()
    const onSelectLevel = vi.fn<(level: string) => void>()
    const onToggleReading = vi.fn<() => void>()
    const onSpeak = vi.fn<() => void>()

    const { rerender } = render(
      <DecathlonToolbar
        productId="chaussettes"
        visibleProducts={DECATHLON_CATALOG}
        searchQuery=""
        level="expert"
        readingMode="standard"
        onSearchChange={onSearchChange}
        onSelectProduct={onSelectProduct}
        onSelectLevel={onSelectLevel}
        onToggleReading={onToggleReading}
        onSpeak={onSpeak}
        t={identity}
      />,
    )

    await user.type(screen.getByRole('searchbox', { name: /Rechercher un produit/i }), 'a')
    expect(onSearchChange).toHaveBeenCalledWith('a')

    await user.click(screen.getByRole('button', { name: /Montre Kiprun GPS 900/i }))
    expect(onSelectProduct).toHaveBeenCalledWith('montre')

    await user.click(screen.getByRole('button', { name: 'Expert' }))
    expect(onSelectLevel).toHaveBeenCalledWith('expert')
    await user.click(screen.getByRole('button', { name: 'Débutant' }))
    expect(onSelectLevel).toHaveBeenCalledWith('debutant')

    await user.click(screen.getByRole('button', { name: /Lecture épurée/i }))
    await user.click(screen.getByRole('button', { name: /Écouter/i }))
    expect(onToggleReading).toHaveBeenCalledOnce()
    expect(onSpeak).toHaveBeenCalledOnce()

    rerender(
      <DecathlonToolbar
        productId="chaussettes"
        visibleProducts={[]}
        searchQuery="xyz"
        level="expert"
        readingMode="standard"
        onSearchChange={onSearchChange}
        onSelectProduct={onSelectProduct}
        onSelectLevel={onSelectLevel}
        onToggleReading={onToggleReading}
        onSpeak={onSpeak}
        t={identity}
      />,
    )
    expect(screen.getByText(/Aucun produit trouvé pour « xyz »/i)).toBeInTheDocument()
  })

  it('renders variant controls for socks and bike plus simplify controls and visuals', async () => {
    const user = userEvent.setup()
    const socks = DECATHLON_CATALOG[0]!
    const bike = DECATHLON_CATALOG[1]!
    const onSelectModel = vi.fn<(i: number) => void>()
    const onSelectSku = vi.fn<(i: number) => void>()
    const onSelectPack = vi.fn<(p: number) => void>()
    const onChangeHeight = vi.fn<(h: number) => void>()
    const onSimplify = vi.fn<() => void>()
    const onReset = vi.fn<() => void>()

    const { rerender } = render(
      <>
        <VariantControls
          product={socks}
          modelIndex={0}
          skuIndex={0}
          packCount={1}
          heightCm={176}
          onSelectModel={onSelectModel}
          onSelectSku={onSelectSku}
          onSelectPack={onSelectPack}
          onChangeHeight={onChangeHeight}
          t={identity}
        />
        <SimplifyControls simplifyStep={1} isSimplifying={false} sku={socks.models[0]!.skus[0]!} onSimplify={onSimplify} onReset={onReset} t={identity} />
        <ProductVisual product={socks} model={socks.models[0]!} t={identity} />
      </>,
    )

    await user.click(screen.getByRole('button', { name: 'noir fumé' }))
    await user.click(screen.getByRole('button', { name: '39/42' }))
    await user.click(screen.getByRole('button', { name: /2 lots/i }))
    await user.click(screen.getByRole('button', { name: /Simplifier le texte/i }))
    await user.click(screen.getByRole('button', { name: /Remettre normal/i }))
    expect(onSelectModel).toHaveBeenCalledWith(1)
    expect(onSelectSku).toHaveBeenCalledWith(1)
    expect(onSelectPack).toHaveBeenCalledWith(2)
    expect(onSimplify).toHaveBeenCalledOnce()
    expect(onReset).toHaveBeenCalledOnce()

    rerender(
      <>
        <VariantControls
          product={bike}
          modelIndex={0}
          skuIndex={0}
          packCount={1}
          heightCm={176}
          onSelectModel={onSelectModel}
          onSelectSku={onSelectSku}
          onSelectPack={onSelectPack}
          onChangeHeight={onChangeHeight}
          t={identity}
        />
        {DECATHLON_CATALOG.slice(2).map((item) => (
          <ProductVisual key={item.id} product={item} model={item.models[0]!} t={identity} />
        ))}
        {DECATHLON_CATALOG.slice(2).map((item) => (
          <ProductVisual key={`${item.id}-fallback`} product={item} model={{ ...item.models[0]!, images: [] }} t={identity} />
        ))}
      </>,
    )
    fireEvent.change(screen.getByRole('slider', { name: /Taille du cycliste/i }), { target: { value: '185' } })
    expect(onChangeHeight).toHaveBeenCalledWith(185)
  })

  it('switches multi-angle photos in ProductVisual and falls back gracefully on image error', async () => {
    const user = userEvent.setup()
    const bike = DECATHLON_CATALOG[1]!

    render(<ProductVisual product={bike} model={bike.models[0]!} t={identity} />)

    const mainImg = screen.getByRole('img', { name: /Vélo gravel SRAM Apex/i })
    expect(mainImg).toHaveAttribute('src', bike.models[0]!.images[0])
    expect(mainImg).toHaveAttribute('fetchpriority', 'high')

    const secondThumb = screen.getByRole('button', { name: /Photo 2 sur 4/i })
    await user.click(secondThumb)
    expect(secondThumb).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('img', { name: /Vélo gravel SRAM Apex/i })).toHaveAttribute('src', bike.models[0]!.images[1])

    fireEvent.error(screen.getByRole('img', { name: /Vélo gravel SRAM Apex/i }))
    expect(screen.getByText(/VAN RYSEL · beige crème/i)).toBeInTheDocument()
  })
})
