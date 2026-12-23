import { Component, computed, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

export interface DailyValue {
  date: string;
  count: number;
}

export interface DailySeries {
  label: string;
  values: DailyValue[];
}

@Component({
  selector: 'app-daily-trend',
  imports: [TranslatePipe],
  templateUrl: './daily-trend.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './daily-trend.component.scss',
})
export class DailyTrendComponent {
  readonly series = input.required<DailySeries[]>();
  readonly endDate = input.required<string>();
  readonly selected = signal<string | null>(null);

  readonly active = computed<DailySeries | null>(() => {
    const series = this.series();
    return series.find((item) => item.label === this.selected()) ?? series[0] ?? null;
  });

  readonly chart = computed(() => {
    const active = this.active();
    if (!active || !active.values.length) return null;
    const end = Date.parse(`${this.endDate()}T00:00:00Z`);
    const counts = new Map(active.values.map(({ date, count }) => [date, count]));
    const max = Math.max(1, ...active.values.map(({ count }) => count));
    const days = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(end - (29 - index) * 86_400_000).toISOString().slice(0, 10);
      const count = counts.get(date) ?? 0;
      return { date, count, x: 4 + index * 292 / 29, y: 110 - count / max * 104 };
    });
    return { days, max, points: days.map(({ x, y }) => `${x},${y}`).join(' ') };
  });

  select(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.selected.set(event.target.value);
  }
}
