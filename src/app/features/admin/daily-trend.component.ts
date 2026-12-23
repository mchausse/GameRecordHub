import { Component, computed, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

export interface DailyValue {
  date: string;
  count: number;
}

export interface DailySeries {
  label: string;
  values: DailyValue[];
}

/** Rounds up to 1, 2 or 5 times a power of ten, for at most four whole-number steps. */
function tickStep(max: number): number {
  const rough = Math.max(1, max / 4);
  const power = 10 ** Math.floor(Math.log10(rough));
  return power * [1, 2, 5, 10].find((factor) => factor * power >= rough)!;
}

@Component({
  selector: 'app-daily-trend',
  imports: [TranslatePipe],
  templateUrl: './daily-trend.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './daily-trend.component.scss',
})
export class DailyTrendComponent {
  private readonly i18n = inject(I18nService);
  readonly series = input.required<DailySeries[]>();
  readonly endDate = input.required<string>();
  readonly selected = signal<string | null>(null);
  readonly hovered = signal<number | null>(null);

  readonly active = computed<DailySeries | null>(() => {
    const series = this.series();
    return series.find((item) => item.label === this.selected()) ?? series[0] ?? null;
  });

  readonly chart = computed(() => {
    const active = this.active();
    if (!active?.values.some(({ count }) => count > 0)) return null;
    const end = Date.parse(`${this.endDate()}T00:00:00Z`);
    const counts = new Map(active.values.map(({ date, count }) => [date, count]));
    const format = new Intl.DateTimeFormat(this.i18n.locale(), { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const values = Array.from({ length: 30 }, (_, index) => {
      const time = end - (29 - index) * 86_400_000;
      return { label: format.format(time), count: counts.get(new Date(time).toISOString().slice(0, 10)) ?? 0 };
    });
    const highest = Math.max(1, ...values.map(({ count }) => count));
    const step = tickStep(highest);
    const top = Math.ceil(highest / step) * step;
    const days = values.map((day) => ({ ...day, height: day.count / top * 100 }));
    return {
      days,
      ticks: Array.from({ length: top / step + 1 }, (_, index) => ({ value: index * step, position: index * step / top * 100 })),
      busiest: days.reduce((best, day) => day.count > best.count ? day : best, days[0]),
    };
  });

  readonly reading = computed(() => {
    const chart = this.chart();
    if (!chart) return '';
    const hovered = this.hovered();
    const day = hovered === null ? chart.busiest : chart.days[hovered];
    return this.i18n.translate(hovered === null ? 'Busiest day: {{date}} ({{count}})' : '{{date}}: {{count}}',
      { date: day.label, count: day.count });
  });

  select(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.selected.set(event.target.value);
  }
}
