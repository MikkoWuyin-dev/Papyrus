/**
 * Reading settings, shown inside the reader's slide-up menu.
 *
 * Every control writes straight to the settings store (lib/settings.ts),
 * so the book restyles while you drag a slider. Nothing here talks to the
 * book engine: the Reader listens to the store and restyles the book.
 *
 * Built from HeroUI pieces: Slider, ToggleButtonGroup, Switch and Button.
 * The colour swatches are plain buttons grouped as a "radio group", which
 * tells screen readers "pick one of these".
 */
import { Button, Label, Slider, Switch, ToggleButton, ToggleButtonGroup } from '@heroui/react'
import type { ReactNode } from 'react'
import type { ReaderTheme } from '../lib/readerTheme'
import {
  ACCENTS,
  DARK_BACKGROUNDS,
  FONTS,
  LIGHT_BACKGROUNDS,
  RANGES,
  settingsStore,
  useReadingSettings,
  type BackgroundOption,
  type ParagraphIndent,
  type ReadingSettings,
  type TextAlign,
} from '../lib/settings'
import { tourStore } from '../lib/tour'
import { CheckIcon } from './icons'

interface Props {
  theme: ReaderTheme
  /** Called when you let go of a slider that moves the text around, so the reader can find your place again. */
  onLayoutSettled: () => void
}

export function ReaderSettings({ theme, onLayoutSettled }: Props) {
  const settings = useReadingSettings()
  const set = settingsStore.update
  const settle = () => onLayoutSettled()

  return (
    // Four groups, split by hairlines: the letters (size, font), the spacing
    // and shape of the text, the colours, and what shows while you read.
    // Tight gaps inside a group, wide ones between groups.
    <div className="divide-y divide-separator px-3">
      <Group first>
        <NumberSlider
          label="Text size"
          value={settings.textSize}
          range={RANGES.textSize}
          format={(v) => `${v}`}
          onChange={(textSize) => set({ textSize })}
          onChangeEnd={settle}
          start={<span className="text-xs font-semibold">A</span>}
          end={<span className="text-lg font-semibold">A</span>}
        />

        <Section title="Font">
          {/* The book's own font spans the top row; the four Papyrus fonts sit two by two under it. */}
          <div role="radiogroup" aria-label="Font" className="grid grid-cols-2 gap-2">
            {FONTS.map((font, index) => (
              <Choice
                key={font.id}
                selected={settings.font === font.id}
                onSelect={() => {
                  set({ font: font.id })
                  settle()
                }}
                label={font.label}
                className={`h-11 justify-center text-[0.9375rem] ${index === 0 ? 'col-span-2' : ''}`}
                style={font.family ? { fontFamily: font.family } : undefined}
              >
                {font.label}
              </Choice>
            ))}
          </div>
        </Section>
      </Group>

      <Group>

        <NumberSlider
          label="Line height"
          value={settings.lineHeight}
          range={RANGES.lineHeight}
          format={(v) => v.toFixed(1)}
          onChange={(lineHeight) => set({ lineHeight })}
          onChangeEnd={settle}
        />

        <NumberSlider
          label="Paragraph spacing"
          value={settings.paragraphSpacing}
          range={RANGES.paragraphSpacing}
          format={(v) => `${v} px`}
          onChange={(paragraphSpacing) => set({ paragraphSpacing })}
          onChangeEnd={settle}
        />

        <Section title="Text alignment">
          <ToggleButtonGroup
            aria-label="Text alignment"
            selectionMode="single"
            disallowEmptySelection
            fullWidth
            selectedKeys={[settings.align]}
            onSelectionChange={(keys) => {
              const [align] = [...keys] as TextAlign[]
              if (!align) return
              set({ align })
              settle()
            }}
          >
            <ToggleButton id="book">Book’s own</ToggleButton>
            <ToggleButton id="left">
              <ToggleButtonGroup.Separator />
              Left
            </ToggleButton>
            <ToggleButton id="justify">
              <ToggleButtonGroup.Separator />
              Justify
            </ToggleButton>
          </ToggleButtonGroup>
        </Section>

        <Section title="Paragraph indent">
          <ToggleButtonGroup
            aria-label="Paragraph indent"
            selectionMode="single"
            disallowEmptySelection
            fullWidth
            selectedKeys={[settings.indent]}
            onSelectionChange={(keys) => {
              const [indent] = [...keys] as ParagraphIndent[]
              if (!indent) return
              set({ indent })
              settle()
            }}
          >
            <ToggleButton id="book">Book’s own</ToggleButton>
            <ToggleButton id="none">
              <ToggleButtonGroup.Separator />
              None
            </ToggleButton>
            <ToggleButton id="indent">
              <ToggleButtonGroup.Separator />
              Indent
            </ToggleButton>
          </ToggleButtonGroup>
        </Section>

      </Group>

      <Group>
        <Section title="Page colour" hint={theme === 'dark' ? 'Dark theme' : 'Light theme'}>
          <PageSwatches settings={settings} theme={theme} />
        </Section>

        <Section title="Accent colour" hint="Buttons and links">
          <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap gap-2.5">
            {ACCENTS.map((accent) => (
              <Swatch
                key={accent.id}
                label={accent.label}
                selected={settings.accent === accent.id}
                background={theme === 'light' && 'fillLight' in accent ? accent.fillLight : accent.fill}
                tick={theme === 'light' && 'onFillLight' in accent ? accent.onFillLight : accent.onFill}
                onSelect={() => set({ accent: accent.id })}
              />
            ))}
          </div>
        </Section>

      </Group>

      <Group>
        <Section title="While reading">
          <div className="space-y-3">
            <Toggle
              label="Back-to-top button"
              isSelected={settings.showBackToTop}
              onChange={(showBackToTop) => set({ showBackToTop })}
            />
            <Toggle
              label="Auto next chapter"
              hint="At the end of a chapter, the next opens after 3 seconds"
              isSelected={settings.autoNextChapter}
              onChange={(autoNextChapter) => set({ autoNextChapter })}
            />
          </div>
        </Section>

        <Section title="Progress">
          <div className="space-y-3">
            <Toggle label="Percent read" isSelected={settings.showPercent} onChange={(showPercent) => set({ showPercent })} />
            <Toggle label="Place in contents (19/81)" isSelected={settings.showChapter} onChange={(showChapter) => set({ showChapter })} />
            <Toggle
              label="Progress bar"
              isSelected={settings.showProgressBar}
              onChange={(showProgressBar) => set({ showProgressBar })}
            />
          </div>
        </Section>

      </Group>

      <div className="space-y-2 pt-5 pb-3">
        {/* Brings back the first-run tour (lib/tour.ts): the reader's part starts as soon as this menu closes, the library's next time you're there. */}
        <Button variant="tertiary" fullWidth onPress={() => tourStore.replay()}>
          Show the tour again
        </Button>
        <Button
          variant="tertiary"
          fullWidth
          onPress={() => {
            settingsStore.reset()
            settle()
          }}
        >
          Reset to default
        </Button>
      </div>
    </div>
  )
}

/** One group of settings. */
function Group({ first = false, children }: { first?: boolean; children: ReactNode }) {
  return <div className={`space-y-5 ${first ? 'pt-1 pb-5' : 'py-5'}`}>{children}</div>
}

/** The page colours for the theme you're in: light pages in light mode, dark pages in dark mode. */
function PageSwatches({ settings, theme }: { settings: ReadingSettings; theme: ReaderTheme }) {
  const list: readonly BackgroundOption[] = theme === 'dark' ? DARK_BACKGROUNDS : LIGHT_BACKGROUNDS
  const current = theme === 'dark' ? settings.darkBackground : settings.lightBackground
  const choose = (id: string) =>
    settingsStore.update(theme === 'dark' ? { darkBackground: id as ReadingSettings['darkBackground'] } : { lightBackground: id as ReadingSettings['lightBackground'] })

  return (
    <div role="radiogroup" aria-label="Page colour" className="flex flex-wrap gap-2.5">
      {list.map((bg) => (
        <Swatch
          key={bg.id}
          label={bg.label}
          selected={current === bg.id}
          background={bg.page}
          tick={bg.text}
          onSelect={() => choose(bg.id)}
        >
          <span className="font-serif text-sm" style={{ color: bg.text }}>
            Aa
          </span>
        </Swatch>
      ))}
    </div>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wider text-muted uppercase">{title}</h3>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      {children}
    </section>
  )
}

interface NumberSliderProps {
  label: string
  value: number
  range: readonly [number, number, number]
  format: (value: number) => string
  onChange: (value: number) => void
  onChangeEnd: () => void
  start?: ReactNode
  end?: ReactNode
}

function NumberSlider({ label, value, range: [min, max, step], format, onChange, onChangeEnd, start, end }: NumberSliderProps) {
  return (
    <Slider
      value={value}
      minValue={min}
      maxValue={max}
      step={step}
      onChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
      onChangeEnd={() => onChangeEnd()}
      className="w-full"
    >
      {/*
        HeroUI lays the slider out as a grid with named areas: label and
        output on the top row, track underneath. Label and Output must be
        direct children so they find their areas; our track row (with the
        small and large "A") is told to take the "track" area itself.
        Wrapping them in plain divs made the track land in the narrow
        output column, which is why it showed as a tiny pill on Android.
      */}
      <Label className="text-xs font-semibold tracking-wider text-muted uppercase">{label}</Label>
      <Slider.Output className="text-sm tabular-nums">{() => format(value)}</Slider.Output>
      <div className="flex items-center gap-3 [grid-area:track]">
        {start && <span aria-hidden className="text-muted">{start}</span>}
        <Slider.Track className="flex-1">
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
        {end && <span aria-hidden className="text-muted">{end}</span>}
      </div>
    </Slider>
  )
}

interface ToggleProps {
  label: string
  /** A short line under the label saying what the switch does. */
  hint?: string
  isSelected: boolean
  onChange: (on: boolean) => void
}

function Toggle({ label, hint, isSelected, onChange }: ToggleProps) {
  return (
    <Switch isSelected={isSelected} onChange={onChange} className="w-full">
      <Switch.Content className="w-full justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <Label className="text-[0.9375rem]">{label}</Label>
          {hint && <span className="text-xs text-muted">{hint}</span>}
        </span>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Content>
    </Switch>
  )
}

interface ChoiceProps {
  selected: boolean
  onSelect: () => void
  label: string
  className?: string
  style?: React.CSSProperties
  children: ReactNode
}

/** A text option in a pick-one group, like the font buttons. */
function Choice({ selected, onSelect, label, className = '', style, children }: ChoiceProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onSelect}
      style={style}
      className={`press flex items-center rounded-xl border px-3 focus-visible:outline-2 focus-visible:outline-focus ${selected ? 'border-accent bg-accent-soft font-semibold text-accent-soft-foreground' : 'border-border bg-surface hover:bg-default'} ${className}`}
    >
      {children}
    </button>
  )
}

interface SwatchProps {
  label: string
  selected: boolean
  background: string
  /** Colour of the tick mark, chosen to show up on `background`. */
  tick: string
  onSelect: () => void
  children?: ReactNode
}

/** A round colour button. Shows a tick when it's the one picked. */
function Swatch({ label, selected, background, tick, onSelect, children }: SwatchProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      title={label}
      onClick={onSelect}
      className={`press grid size-11 place-items-center rounded-full border border-black/10 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus dark:border-white/15 ${selected ? 'ring-2 ring-focus ring-offset-2 ring-offset-overlay' : ''}`}
      style={{ background }}
    >
      {selected ? <CheckIcon width={20} height={20} className="pop-in" style={{ color: tick }} /> : children}
    </button>
  )
}
