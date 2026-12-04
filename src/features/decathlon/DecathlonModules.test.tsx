import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DECATHLON_CATALOG } from './catalog.ts'
import { ProductMainCard, SecondaryModules } from './DecathlonModules.tsx'

const identity = (text: string): string => text
const noop = (): void => undefined

describe('DecathlonModules', () => {
  it('renders ProductMainCard with discount, glossary when beginner, and pack price for socks', () => {
    const bike = DECATHLON_CATALOG[1]!
    const { rerender } = render(
      <ProductMainCard
        selection={{ product: bike, model: bike.models[0]!, sku: bike.models[0]!.skus[0]! }}
        level="debutant"
        readingMode="standard"
        modelIndex={0}
        skuIndex={0}
        packCount={1}
        heightCm={176}
        displayedText={bike.beginnerPitch}
        simplifyStep={0}
        isSimplifying={false}
        onSelectModel={noop}
        onSelectSku={noop}
        onSelectPack={noop}
        onChangeHeight={noop}
        onSimplify={noop}
        onResetSimplify={noop}
        t={identity}
      />,
    )

    expect(screen.getByText('−15 %')).toBeInTheDocument()
    expect(screen.getByText(/Glossaire simplifié/i)).toBeInTheDocument()
    expect(screen.getByText('★ 4,46/5 (137 avis)')).toBeInTheDocument()

    const socks = DECATHLON_CATALOG[0]!
    rerender(
      <ProductMainCard
        selection={{ product: socks, model: socks.models[0]!, sku: socks.models[0]!.skus[0]! }}
        level="expert"
        readingMode="standard"
        modelIndex={0}
        skuIndex={0}
        packCount={3}
        heightCm={176}
        displayedText={socks.expertPitch}
        simplifyStep={0}
        isSimplifying={false}
        onSelectModel={noop}
        onSelectSku={noop}
        onSelectPack={noop}
        onChangeHeight={noop}
        onSimplify={noop}
        onResetSimplify={noop}
        t={identity}
      />,
    )

    expect(screen.getByText('11,97 €')).toBeInTheDocument()
    expect(screen.queryByText(/Glossaire simplifié/i)).not.toBeInTheDocument()
  })

  it('renders SecondaryModules spec tabs, secure external links and carbon breakdown', async () => {
    const user = userEvent.setup()
    const bike = DECATHLON_CATALOG[1]!
    const onSelectSpec = vi.fn<(id: string) => void>()

    const { rerender } = render(
      <SecondaryModules
        product={bike}
        model={bike.models[0]!}
        level="expert"
        activeSpecId="transmission"
        onSelectSpec={onSelectSpec}
        t={identity}
      />,
    )

    await user.click(screen.getByRole('tab', { name: /Cadre Alu & Fourche Carbone/i }))
    expect(onSelectSpec).toHaveBeenCalledWith('cadre')
    expect(screen.getByRole('link', { name: /Pièces détachées/i })).toHaveAttribute('rel', 'noopener noreferrer')

    const socks = DECATHLON_CATALOG[0]!
    rerender(
      <SecondaryModules
        product={socks}
        model={socks.models[0]!}
        level="debutant"
        activeSpecId="bouclette"
        onSelectSpec={onSelectSpec}
        t={identity}
      />,
    )
    expect(screen.getByText(/Impact carbone : 1.45 kg CO₂e/i)).toBeInTheDocument()
  })
})
